ALTER TABLE public.store_settings
  ADD COLUMN whatsapp_dish_country_code TEXT NOT NULL DEFAULT '+1',
  ADD COLUMN whatsapp_dish_number TEXT NOT NULL DEFAULT '15551234567',
  ADD COLUMN whatsapp_food_product_country_code TEXT NOT NULL DEFAULT '+1',
  ADD COLUMN whatsapp_food_product_number TEXT NOT NULL DEFAULT '15551234567';

UPDATE public.store_settings
SET
  whatsapp_dish_country_code = whatsapp_country_code,
  whatsapp_dish_number = whatsapp_number,
  whatsapp_food_product_country_code = whatsapp_country_code,
  whatsapp_food_product_number = whatsapp_number;

ALTER TABLE public.orders
  ADD COLUMN order_type TEXT;

UPDATE public.orders AS o
SET order_type = item_types.product_type
FROM (
  SELECT
    oi.order_id,
    MIN(p.product_type) AS product_type
  FROM public.order_items AS oi
  JOIN public.products AS p ON p.id = oi.product_id
  GROUP BY oi.order_id
  HAVING COUNT(DISTINCT p.product_type) = 1
) AS item_types
WHERE o.id = item_types.order_id;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_order_type_check
  CHECK (order_type IS NULL OR order_type IN ('dish', 'food_product'));

CREATE OR REPLACE FUNCTION public.create_public_orders_by_section(payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_created_order JSONB;
  v_order public.orders%ROWTYPE;
  v_settings public.store_settings%ROWTYPE;
  v_order_id UUID;
  v_market_order_id UUID;
  v_market_order_number TEXT;
  v_order_ids UUID[];
  v_orders JSONB;
  v_year INT := EXTRACT(YEAR FROM NOW())::INT;
  v_seq BIGINT;

  v_dish_item_count INT := 0;
  v_food_item_count INT := 0;
  v_dish_subtotal INT := 0;
  v_food_subtotal INT := 0;
  v_dish_discount INT := 0;
  v_food_discount INT := 0;
BEGIN
  -- Reuse the existing atomic checkout validation, stock handling and promo accounting.
  v_created_order := public.create_public_order(payload);
  v_order_id := NULLIF(v_created_order->>'id', '')::UUID;

  IF v_order_id IS NULL THEN
    RAISE EXCEPTION 'The order was not confirmed by the server' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = v_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The created order could not be loaded' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_settings
  FROM public.store_settings
  ORDER BY created_at ASC
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Store settings are not configured' USING ERRCODE = '22023';
  END IF;

  SELECT
    COUNT(*) FILTER (WHERE p.product_type = 'dish'),
    COUNT(*) FILTER (WHERE p.product_type = 'food_product'),
    COALESCE(SUM(oi.total_price_cents) FILTER (WHERE p.product_type = 'dish'), 0),
    COALESCE(SUM(oi.total_price_cents) FILTER (WHERE p.product_type = 'food_product'), 0)
  INTO v_dish_item_count, v_food_item_count, v_dish_subtotal, v_food_subtotal
  FROM public.order_items AS oi
  JOIN public.products AS p ON p.id = oi.product_id
  WHERE oi.order_id = v_order_id;

  IF v_dish_item_count + v_food_item_count = 0 THEN
    RAISE EXCEPTION 'The order does not contain available products' USING ERRCODE = '22023';
  END IF;

  IF v_dish_item_count > 0
     AND v_settings.whatsapp_dish_number !~ '^[0-9]{10,15}$' THEN
    RAISE EXCEPTION 'The Dishes WhatsApp destination is not configured' USING ERRCODE = '22023';
  END IF;

  IF v_food_item_count > 0
     AND v_settings.whatsapp_food_product_number !~ '^[0-9]{10,15}$' THEN
    RAISE EXCEPTION 'The African Market WhatsApp destination is not configured' USING ERRCODE = '22023';
  END IF;

  IF v_order.subtotal_cents > 0 THEN
    v_dish_discount := ROUND(
      v_order.discount_cents::NUMERIC * v_dish_subtotal / v_order.subtotal_cents
    )::INT;
  END IF;
  v_food_discount := v_order.discount_cents - v_dish_discount;

  IF v_dish_item_count > 0 AND v_food_item_count > 0 THEN
    v_market_order_id := uuid_generate_v4();

    INSERT INTO public.order_counters (year, last_value)
    VALUES (v_year, 1)
    ON CONFLICT (year) DO UPDATE
      SET last_value = order_counters.last_value + 1
    RETURNING last_value INTO v_seq;

    v_market_order_number := FORMAT('NINI-%s-%s', v_year, LPAD(v_seq::TEXT, 6, '0'));

    INSERT INTO public.orders (
      id, order_number, customer_id, customer_name, customer_email, customer_phone,
      shipping_address, subtotal_cents, discount_cents, estimated_shipping_cents,
      estimated_tax_cents, estimated_total_cents, currency, status,
      notes_customer, whatsapp_number_used, language_used, order_type
    ) VALUES (
      v_market_order_id, v_market_order_number, v_order.customer_id,
      v_order.customer_name, v_order.customer_email, v_order.customer_phone,
      v_order.shipping_address, v_food_subtotal, v_food_discount, 0,
      0, GREATEST(0, v_food_subtotal - v_food_discount), v_order.currency,
      v_order.status, v_order.notes_customer, v_settings.whatsapp_food_product_number,
      v_order.language_used, 'food_product'
    );

    INSERT INTO public.order_items (
      order_id, product_id, variant_id, product_name_snapshot,
      variant_name_snapshot, sku_snapshot, image_url_snapshot,
      unit_price_cents, quantity, total_price_cents
    )
    SELECT
      v_market_order_id, oi.product_id, oi.variant_id, oi.product_name_snapshot,
      oi.variant_name_snapshot, oi.sku_snapshot, oi.image_url_snapshot,
      oi.unit_price_cents, oi.quantity, oi.total_price_cents
    FROM public.order_items AS oi
    JOIN public.products AS p ON p.id = oi.product_id
    WHERE oi.order_id = v_order_id
      AND p.product_type = 'food_product';

    DELETE FROM public.order_items AS oi
    USING public.products AS p
    WHERE oi.order_id = v_order_id
      AND p.id = oi.product_id
      AND p.product_type = 'food_product';

    UPDATE public.orders
    SET
      subtotal_cents = v_dish_subtotal,
      discount_cents = v_dish_discount,
      estimated_total_cents = GREATEST(0, v_dish_subtotal - v_dish_discount),
      whatsapp_number_used = v_settings.whatsapp_dish_number,
      order_type = 'dish',
      updated_at = NOW()
    WHERE id = v_order_id;

    INSERT INTO public.order_status_history (
      order_id, previous_status, new_status, changed_by, comment
    ) VALUES (
      v_market_order_id, NULL, 'pending_confirmation', auth.uid(),
      'Order created from public checkout (African Market split)'
    );

    v_order_ids := ARRAY[v_order_id, v_market_order_id];
  ELSIF v_dish_item_count > 0 THEN
    UPDATE public.orders
    SET
      whatsapp_number_used = v_settings.whatsapp_dish_number,
      order_type = 'dish',
      updated_at = NOW()
    WHERE id = v_order_id;

    v_order_ids := ARRAY[v_order_id];
  ELSE
    UPDATE public.orders
    SET
      whatsapp_number_used = v_settings.whatsapp_food_product_number,
      order_type = 'food_product',
      updated_at = NOW()
    WHERE id = v_order_id;

    v_order_ids := ARRAY[v_order_id];
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      to_jsonb(o) || jsonb_build_object(
        'items',
        COALESCE(
          (
            SELECT jsonb_agg(to_jsonb(oi) ORDER BY oi.created_at, oi.id)
            FROM public.order_items AS oi
            WHERE oi.order_id = o.id
          ),
          '[]'::JSONB
        )
      )
      ORDER BY o.order_number
    ),
    '[]'::JSONB
  )
  INTO v_orders
  FROM public.orders AS o
  WHERE o.id = ANY(v_order_ids);

  RETURN jsonb_build_object('orders', v_orders);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_public_orders_by_section(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_public_orders_by_section(JSONB) TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.create_public_order(JSONB) FROM anon, authenticated;
