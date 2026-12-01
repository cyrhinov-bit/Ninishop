-- ============================================================================
-- PRODUCT AVAILABILITY WITHOUT EXACT QUANTITY
-- Adds an explicit in-stock/out-of-stock flag for products that do not track
-- exact quantities, and keeps order creation / cancellation consistent.
-- ============================================================================

SET search_path = public, extensions;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS is_in_stock BOOLEAN NOT NULL DEFAULT TRUE;

-- Backfill: products already using status-only mode keep their previously
-- visible availability (stock_quantity > 0). Products tracking exact
-- quantities ignore this flag and keep using stock_quantity.
UPDATE public.products
SET is_in_stock = (stock_quantity > 0)
WHERE track_inventory = FALSE;

CREATE OR REPLACE FUNCTION public.create_public_order(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_items JSONB := COALESCE(payload->'items', '[]'::JSONB);
  v_customer JSONB := COALESCE(payload->'customer', '{}'::JSONB);
  v_language TEXT := COALESCE(NULLIF(TRIM(payload->>'language'), ''), 'en');
  v_promo_code TEXT := NULLIF(UPPER(TRIM(COALESCE(payload->>'promo_code', ''))), '');

  v_settings public.store_settings%ROWTYPE;
  v_item JSONB;
  v_lines JSONB := '[]'::JSONB;

  v_product public.products%ROWTYPE;
  v_variant public.product_variants%ROWTYPE;

  v_qty INT;
  v_unit INT;
  v_subtotal INT := 0;
  v_discount INT := 0;
  v_total INT;
  v_promo public.promotions%ROWTYPE;

  v_first_name TEXT;
  v_last_name TEXT;
  v_name TEXT;
  v_phone TEXT;
  v_email TEXT;
  v_address1 TEXT;
  v_address2 TEXT;
  v_city TEXT;
  v_state TEXT;
  v_zip TEXT;
  v_country TEXT;
  v_notes TEXT;
  v_shipping JSONB;

  v_customer_id UUID;
  v_order_id UUID := uuid_generate_v4();
  v_order_number TEXT;
  v_year INT := EXTRACT(YEAR FROM NOW())::INT;
  v_seq BIGINT;
  v_result JSONB;
BEGIN
  -- ---- Payload validation -------------------------------------------------
  IF jsonb_typeof(v_items) <> 'array' OR jsonb_array_length(v_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item' USING ERRCODE = '22023';
  END IF;

  IF jsonb_array_length(v_items) > 50 THEN
    RAISE EXCEPTION 'Order exceeds the maximum number of line items' USING ERRCODE = '22023';
  END IF;

  IF v_language NOT IN ('en', 'fr') THEN
    v_language := 'en';
  END IF;

  v_first_name := NULLIF(TRIM(v_customer->>'first_name'), '');
  v_last_name := NULLIF(TRIM(v_customer->>'last_name'), '');
  v_name := TRIM(CONCAT_WS(' ', v_first_name, v_last_name));
  v_phone := TRIM(COALESCE(v_customer->>'phone', ''));
  v_email := NULLIF(TRIM(v_customer->>'email'), '');
  v_address1 := NULLIF(TRIM(v_customer->>'address_line1'), '');
  v_address2 := NULLIF(TRIM(v_customer->>'address_line2'), '');
  v_city := NULLIF(TRIM(v_customer->>'city'), '');
  v_state := UPPER(NULLIF(TRIM(v_customer->>'state'), ''));
  v_zip := NULLIF(TRIM(v_customer->>'zip_code'), '');
  v_country := COALESCE(NULLIF(TRIM(v_customer->>'country'), ''), 'United States');
  v_notes := NULLIF(TRIM(v_customer->>'notes'), '');

  IF v_name = '' THEN
    RAISE EXCEPTION 'A full customer name is required' USING ERRCODE = '22023';
  END IF;

  IF LENGTH(regexp_replace(v_phone, '\D', '', 'g')) < 10 THEN
    RAISE EXCEPTION 'A valid phone number is required' USING ERRCODE = '22023';
  END IF;

  IF v_address1 IS NULL OR v_city IS NULL OR v_state IS NULL THEN
    RAISE EXCEPTION 'A complete shipping address is required' USING ERRCODE = '22023';
  END IF;

  IF v_zip IS NULL OR v_zip !~ '^\d{5}(-\d{4})?$' THEN
    RAISE EXCEPTION 'A valid US ZIP code is required' USING ERRCODE = '22023';
  END IF;

  -- ---- Store configuration ------------------------------------------------
  SELECT * INTO v_settings FROM public.store_settings ORDER BY created_at LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Store settings are not configured' USING ERRCODE = '22023';
  END IF;
  IF NOT v_settings.enable_whatsapp_orders THEN
    RAISE EXCEPTION 'WhatsApp ordering is temporarily disabled' USING ERRCODE = '22023';
  END IF;

  -- ---- Verify items, prices and stock (row locks) -------------------------
  FOR v_item IN
    SELECT value
    FROM jsonb_array_elements(v_items) WITH ORDINALITY AS t(value, ord)
    ORDER BY (value->>'product_id'), ord
  LOOP
    v_qty := COALESCE((v_item->>'quantity')::INT, 0);
    IF v_qty <= 0 OR v_qty > 100 THEN
      RAISE EXCEPTION 'Invalid quantity for one or more items' USING ERRCODE = '22023';
    END IF;

    IF NULLIF(v_item->>'product_id', '') IS NULL THEN
      RAISE EXCEPTION 'Missing product id' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::UUID
    FOR UPDATE;

    IF NOT FOUND OR NOT v_product.is_published THEN
      RAISE EXCEPTION 'Product is no longer available' USING ERRCODE = '22023';
    END IF;

    -- Status-only products (no exact quantity) expose an explicit availability flag.
    IF NOT v_product.track_inventory AND NOT v_product.is_in_stock THEN
      RAISE EXCEPTION 'Product is out of stock: %', v_product.name_en USING ERRCODE = '22023';
    END IF;

    v_variant := NULL;

    IF NULLIF(v_item->>'variant_id', '') IS NOT NULL THEN
      SELECT * INTO v_variant
      FROM public.product_variants
      WHERE id = (v_item->>'variant_id')::UUID
        AND product_id = v_product.id
      FOR UPDATE;

      IF NOT FOUND OR NOT v_variant.is_active THEN
        RAISE EXCEPTION 'Product variant is no longer available' USING ERRCODE = '22023';
      END IF;

      v_unit := COALESCE(v_variant.price_override_cents, v_product.base_price_cents);

      IF v_product.track_inventory THEN
        IF v_variant.stock_quantity < v_qty THEN
          RAISE EXCEPTION 'Insufficient stock for %', v_product.name_en USING ERRCODE = '22023';
        END IF;

        UPDATE public.product_variants
        SET stock_quantity = stock_quantity - v_qty
        WHERE id = v_variant.id;
      END IF;
    ELSE
      v_unit := v_product.base_price_cents;

      IF v_product.track_inventory THEN
        IF v_product.stock_quantity < v_qty THEN
          RAISE EXCEPTION 'Insufficient stock for %', v_product.name_en USING ERRCODE = '22023';
        END IF;

        UPDATE public.products
        SET stock_quantity = stock_quantity - v_qty
        WHERE id = v_product.id;
      END IF;
    END IF;

    v_subtotal := v_subtotal + (v_unit * v_qty);

    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id', v_product.id,
      'variant_id', v_variant.id,
      'product_name', CASE WHEN v_language = 'fr' THEN v_product.name_fr ELSE v_product.name_en END,
      'variant_name', CASE
        WHEN v_variant.id IS NULL THEN NULL
        WHEN v_language = 'fr' THEN v_variant.option_type || ': ' || v_variant.option_value_fr
        ELSE v_variant.option_type || ': ' || v_variant.option_value_en
      END,
      'sku', COALESCE(v_variant.sku, v_product.sku),
      'image_url', COALESCE(
        v_variant.image_url,
        (SELECT pi.image_url
         FROM public.product_images pi
         WHERE pi.product_id = v_product.id
         ORDER BY pi.is_primary DESC, pi.display_order ASC
         LIMIT 1)
      ),
      'unit_price_cents', v_unit,
      'quantity', v_qty,
      'total_price_cents', v_unit * v_qty
    ));
  END LOOP;

  -- ---- Promotion (server-side validation only) ----------------------------
  IF v_promo_code IS NOT NULL THEN
    SELECT * INTO v_promo
    FROM public.promotions
    WHERE UPPER(code) = v_promo_code
    FOR UPDATE;

    IF NOT FOUND OR NOT v_promo.is_active THEN
      RAISE EXCEPTION 'Invalid or inactive promotional code' USING ERRCODE = '22023';
    END IF;

    IF (v_promo.start_at IS NOT NULL AND v_promo.start_at > NOW())
       OR (v_promo.end_at IS NOT NULL AND v_promo.end_at < NOW()) THEN
      RAISE EXCEPTION 'This promotional code is not currently valid' USING ERRCODE = '22023';
    END IF;

    IF v_subtotal < v_promo.min_order_cents THEN
      RAISE EXCEPTION 'The order does not meet the promotional minimum' USING ERRCODE = '22023';
    END IF;

    IF v_promo.discount_type = 'percentage' THEN
      v_discount := ROUND(v_subtotal * v_promo.discount_value / 100.0)::INT;
    ELSE
      v_discount := LEAST(v_subtotal, v_promo.discount_value);
    END IF;

    v_discount := GREATEST(0, LEAST(v_discount, v_subtotal));

    UPDATE public.promotions
    SET usage_count = usage_count + 1
    WHERE id = v_promo.id;
  END IF;

  v_total := GREATEST(0, v_subtotal - v_discount);

  -- ---- Customer record ----------------------------------------------------
  SELECT id INTO v_customer_id
  FROM public.customers
  WHERE regexp_replace(phone, '\D', '', 'g') = regexp_replace(v_phone, '\D', '', 'g')
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_customer_id IS NULL THEN
    INSERT INTO public.customers (
      first_name, last_name, phone, email,
      address_line1, address_line2, city, state, zip_code, country, notes
    ) VALUES (
      COALESCE(v_first_name, ''), COALESCE(v_last_name, ''), v_phone, v_email,
      v_address1, v_address2, v_city, v_state, v_zip, v_country, v_notes
    )
    RETURNING id INTO v_customer_id;
  ELSE
    UPDATE public.customers SET
      first_name = COALESCE(v_first_name, first_name),
      last_name = COALESCE(v_last_name, last_name),
      email = COALESCE(v_email, email),
      address_line1 = v_address1,
      address_line2 = v_address2,
      city = v_city,
      state = v_state,
      zip_code = v_zip,
      country = v_country,
      notes = v_notes,
      updated_at = NOW()
    WHERE id = v_customer_id;
  END IF;

  -- ---- Unique sequential order number ------------------------------------
  INSERT INTO public.order_counters (year, last_value)
  VALUES (v_year, 1)
  ON CONFLICT (year) DO UPDATE
    SET last_value = order_counters.last_value + 1
  RETURNING last_value INTO v_seq;

  v_order_number := FORMAT('NINI-%s-%s', v_year, LPAD(v_seq::TEXT, 6, '0'));

  -- Snapshot exposed to the frontend (camelCase, matches CustomerInfo)
  v_shipping := jsonb_build_object(
    'firstName', COALESCE(v_first_name, ''),
    'lastName', COALESCE(v_last_name, ''),
    'phone', v_phone,
    'email', v_email,
    'addressLine1', v_address1,
    'addressLine2', v_address2,
    'city', v_city,
    'state', v_state,
    'zipCode', v_zip,
    'country', v_country,
    'notes', v_notes
  );

  -- ---- Persist order ------------------------------------------------------
  INSERT INTO public.orders (
    id, order_number, customer_id, customer_name, customer_email, customer_phone,
    shipping_address, subtotal_cents, discount_cents, estimated_shipping_cents,
    estimated_tax_cents, estimated_total_cents, currency, status,
    notes_customer, whatsapp_number_used, language_used
  ) VALUES (
    v_order_id, v_order_number, v_customer_id, v_name, v_email, v_phone,
    v_shipping, v_subtotal, v_discount, 0,
    0, v_total, 'USD', 'pending_confirmation',
    v_notes, v_settings.whatsapp_number, v_language
  );

  INSERT INTO public.order_items (
    order_id, product_id, variant_id, product_name_snapshot,
    variant_name_snapshot, sku_snapshot, image_url_snapshot,
    unit_price_cents, quantity, total_price_cents
  )
  SELECT
    v_order_id,
    (line->>'product_id')::UUID,
    NULLIF(line->>'variant_id', '')::UUID,
    line->>'product_name',
    line->>'variant_name',
    line->>'sku',
    line->>'image_url',
    (line->>'unit_price_cents')::INT,
    (line->>'quantity')::INT,
    (line->>'total_price_cents')::INT
  FROM jsonb_array_elements(v_lines) AS t(line);

  INSERT INTO public.order_status_history (
    order_id, previous_status, new_status, changed_by, comment
  ) VALUES (
    v_order_id, NULL, 'pending_confirmation', auth.uid(), 'Order created from public checkout'
  );

  -- ---- Return certified snapshot -----------------------------------------
  SELECT jsonb_build_object(
    'id', o.id,
    'order_number', o.order_number,
    'customer_id', o.customer_id,
    'customer_name', o.customer_name,
    'customer_email', o.customer_email,
    'customer_phone', o.customer_phone,
    'shipping_address', o.shipping_address,
    'subtotal_cents', o.subtotal_cents,
    'discount_cents', o.discount_cents,
    'estimated_shipping_cents', o.estimated_shipping_cents,
    'estimated_tax_cents', o.estimated_tax_cents,
    'estimated_total_cents', o.estimated_total_cents,
    'currency', o.currency,
    'status', o.status,
    'notes_internal', o.notes_internal,
    'notes_customer', o.notes_customer,
    'tracking_carrier', o.tracking_carrier,
    'tracking_number', o.tracking_number,
    'whatsapp_number_used', o.whatsapp_number_used,
    'whatsapp_opened_at', o.whatsapp_opened_at,
    'language_used', o.language_used,
    'created_at', o.created_at,
    'updated_at', o.updated_at,
    'items', COALESCE(
      (SELECT jsonb_agg(to_jsonb(oi) ORDER BY oi.created_at)
       FROM public.order_items oi
       WHERE oi.order_id = o.id),
      '[]'::JSONB
    )
  ) INTO v_result
  FROM public.orders o
  WHERE o.id = v_order_id;

  RETURN v_result;
END;
$function$
;

REVOKE ALL ON FUNCTION public.create_public_order(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_public_order(JSONB) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_order_status(p_order_id uuid, p_new_status text, p_carrier text DEFAULT NULL::text, p_tracking text DEFAULT NULL::text, p_comment text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_order public.orders%ROWTYPE;
  v_previous TEXT;
  v_item public.order_items%ROWTYPE;
  v_result JSONB;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;

  IF p_new_status NOT IN (
    'pending_confirmation', 'confirmed', 'processing',
    'shipped', 'delivered', 'cancelled'
  ) THEN
    RAISE EXCEPTION 'Invalid order status' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = '22023';
  END IF;

  v_previous := v_order.status;

  IF v_previous = 'cancelled' AND p_new_status <> 'cancelled' THEN
    RAISE EXCEPTION 'A cancelled order cannot be reopened' USING ERRCODE = '22023';
  END IF;

  IF p_new_status = 'shipped'
     AND COALESCE(NULLIF(TRIM(p_tracking), ''), v_order.tracking_number, '') = '' THEN
    RAISE EXCEPTION 'A tracking number is required to mark an order as shipped' USING ERRCODE = '22023';
  END IF;

  IF p_new_status = 'cancelled' AND v_previous <> 'cancelled' THEN
    FOR v_item IN SELECT * FROM public.order_items WHERE order_id = p_order_id LOOP
      IF v_item.variant_id IS NOT NULL THEN
        UPDATE public.product_variants pv
        SET stock_quantity = pv.stock_quantity + v_item.quantity
        FROM public.products p
        WHERE pv.id = v_item.variant_id
          AND p.id = pv.product_id
          AND p.track_inventory = TRUE;
      ELSIF v_item.product_id IS NOT NULL THEN
        UPDATE public.products
        SET stock_quantity = stock_quantity + v_item.quantity
        WHERE id = v_item.product_id AND track_inventory = TRUE;
      END IF;
    END LOOP;
  END IF;

  UPDATE public.orders SET
    status = p_new_status,
    tracking_carrier = COALESCE(NULLIF(TRIM(p_carrier), ''), tracking_carrier),
    tracking_number = COALESCE(NULLIF(TRIM(p_tracking), ''), tracking_number),
    updated_at = NOW()
  WHERE id = p_order_id;

  INSERT INTO public.order_status_history (
    order_id, previous_status, new_status, changed_by, comment
  ) VALUES (
    p_order_id, v_previous, p_new_status, auth.uid(), NULLIF(TRIM(p_comment), '')
  );

  SELECT to_jsonb(o) || jsonb_build_object(
    'items', COALESCE(
      (SELECT jsonb_agg(to_jsonb(oi) ORDER BY oi.created_at)
       FROM public.order_items oi
       WHERE oi.order_id = o.id),
      '[]'::JSONB
    )
  ) INTO v_result
  FROM public.orders o
  WHERE o.id = p_order_id;

  RETURN v_result;
END;
$function$
;

GRANT EXECUTE ON FUNCTION public.update_order_status(UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;
