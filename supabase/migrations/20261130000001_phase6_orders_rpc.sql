-- ============================================================================
-- NINISHOP PHASE 6 HARDENING
-- Atomic WhatsApp order creation, promotions, admin status workflow,
-- stock reservation/restoration, storage buckets and profile bootstrap.
-- No payment tables, no payment statuses, no online payment gateway.
-- ============================================================================

SET search_path = public, extensions;

-- ----------------------------------------------------------------------------
-- 1. PROMOTIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.promotions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed_amount')),
  discount_value INT NOT NULL CHECK (discount_value >= 0),
  min_order_cents INT NOT NULL DEFAULT 0 CHECK (min_order_cents >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  usage_count INT NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read active promotions" ON public.promotions;
CREATE POLICY "Public read active promotions" ON public.promotions
  FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Admin full access promotions" ON public.promotions;
CREATE POLICY "Admin full access promotions" ON public.promotions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE INDEX IF NOT EXISTS idx_promotions_code ON public.promotions (UPPER(code));

-- ----------------------------------------------------------------------------
-- 2. ORDER NUMBER COUNTERS (atomic, concurrency safe)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_counters (
  year INT PRIMARY KEY,
  last_value BIGINT NOT NULL DEFAULT 0 CHECK (last_value >= 0)
);

-- Counters are internal only: no API access, even to authenticated users.
ALTER TABLE public.order_counters ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3. PROFILE BOOTSTRAP + SELF READ POLICY
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, role, full_name)
  VALUES (
    NEW.id,
    'customer',
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, ''), '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill profiles for existing accounts
INSERT INTO public.profiles (id, role, full_name)
SELECT id, 'customer', split_part(COALESCE(email, ''), '@', 1)
FROM auth.users
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- 4. UPDATED_AT TRIGGERS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'store_settings', 'categories', 'products',
    'hero_slides', 'customers', 'orders', 'promotions'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS set_%s_updated_at ON public.%I', t, t);
    EXECUTE format(
      'CREATE TRIGGER set_%s_updated_at BEFORE UPDATE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
      t, t
    );
  END LOOP;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. DEFAULT STORE SETTINGS ROW
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.store_settings) THEN
    INSERT INTO public.store_settings DEFAULT VALUES;
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. CREATE_PUBLIC_ORDER
-- The frontend only sends product/variant ids and quantities.
-- Prices, totals, promo discounts and stock are certified server-side.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_public_order(payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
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

      IF v_variant.stock_quantity < v_qty THEN
        RAISE EXCEPTION 'Insufficient stock for %', v_product.name_en USING ERRCODE = '22023';
      END IF;

      UPDATE public.product_variants
      SET stock_quantity = stock_quantity - v_qty
      WHERE id = v_variant.id;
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
$$;

REVOKE ALL ON FUNCTION public.create_public_order(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_public_order(JSONB) TO anon, authenticated;

-- Records that the customer clicked the WhatsApp link. This is informational
-- only: opening wa.me is not proof that the message was actually sent.
CREATE OR REPLACE FUNCTION public.mark_order_whatsapp_opened(p_order_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
BEGIN
  UPDATE public.orders
  SET whatsapp_opened_at = COALESCE(whatsapp_opened_at, NOW())
  WHERE id = p_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_order_whatsapp_opened(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_order_whatsapp_opened(UUID) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 7. ADMIN STATUS WORKFLOW (history + automatic restock on cancellation)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_order_status(
  p_order_id UUID,
  p_new_status TEXT,
  p_carrier TEXT DEFAULT NULL,
  p_tracking TEXT DEFAULT NULL,
  p_comment TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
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
        UPDATE public.product_variants
        SET stock_quantity = stock_quantity + v_item.quantity
        WHERE id = v_item.variant_id;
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
$$;

REVOKE ALL ON FUNCTION public.update_order_status(UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_order_status(UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 8. STORAGE BUCKETS + POLICIES
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('products', 'products', TRUE),
  ('categories', 'categories', TRUE),
  ('banners', 'banners', TRUE)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'storage' AND tablename = 'objects') THEN
    DROP POLICY IF EXISTS "Public read store media" ON storage.objects;
    CREATE POLICY "Public read store media" ON storage.objects
      FOR SELECT USING (bucket_id IN ('products', 'categories', 'banners'));

    DROP POLICY IF EXISTS "Admins manage store media" ON storage.objects;
    CREATE POLICY "Admins manage store media" ON storage.objects
      FOR ALL TO authenticated
      USING (bucket_id IN ('products', 'categories', 'banners') AND public.is_admin())
      WITH CHECK (bucket_id IN ('products', 'categories', 'banners') AND public.is_admin());
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 9. PERFORMANCE INDEXES
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products (category_id);
CREATE INDEX IF NOT EXISTS idx_products_published ON public.products (is_published);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_history_order ON public.order_status_history (order_id);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers (phone);
