-- ============================================================================
-- ONLINE PAYMENTS (STRIPE) + MULTI-CARRIER SHIPPING (SHIPPO)
-- Replaces the WhatsApp ordering flow. Orders are now:
--   pending_payment -> confirmed (paid) -> processing (label bought)
--   -> shipped -> delivered            (or cancelled)
-- Payment and shipping states are tracked in their own columns/tables.
--
-- Every Stripe/Shippo call happens in Supabase Edge Functions (service role).
-- The functions below that create, pay or release orders are therefore
-- granted to service_role only: browsers can no longer create orders.
--
-- Purely additive for existing data: the WhatsApp columns are kept (history),
-- they are simply no longer written.
-- ============================================================================

SET search_path = public, extensions;

-- ----------------------------------------------------------------------------
-- 1. PRODUCT WEIGHTS (needed for real carrier rates)
-- ----------------------------------------------------------------------------
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS weight NUMERIC(10, 3) CHECK (weight IS NULL OR weight > 0),
  ADD COLUMN IF NOT EXISTS weight_unit TEXT NOT NULL DEFAULT 'lb'
    CHECK (weight_unit IN ('lb', 'oz', 'kg', 'g'));

-- Optional per-variant override, expressed in the product's weight_unit.
ALTER TABLE public.product_variants
  ADD COLUMN IF NOT EXISTS weight NUMERIC(10, 3) CHECK (weight IS NULL OR weight > 0);

-- ----------------------------------------------------------------------------
-- 2. SHIPPING SETTINGS (singleton, admin only: contains the origin address)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shipping_settings (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  enabled_carriers TEXT[] NOT NULL DEFAULT ARRAY['usps', 'ups', 'fedex'],
  origin_name TEXT NOT NULL DEFAULT '',
  origin_company TEXT,
  origin_street1 TEXT NOT NULL DEFAULT '',
  origin_street2 TEXT,
  origin_city TEXT NOT NULL DEFAULT '',
  origin_state TEXT NOT NULL DEFAULT '',
  origin_zip TEXT NOT NULL DEFAULT '',
  origin_country TEXT NOT NULL DEFAULT 'US',
  origin_phone TEXT NOT NULL DEFAULT '',
  origin_email TEXT,
  -- How long a quoted rate may be used to start a payment.
  rate_validity_minutes INT NOT NULL DEFAULT 30 CHECK (rate_validity_minutes BETWEEN 5 AND 1440),
  label_file_type TEXT NOT NULL DEFAULT 'PDF'
    CHECK (label_file_type IN ('PDF', 'PDF_4x6', 'PNG', 'ZPLII')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT shipping_settings_carriers_check
    CHECK (enabled_carriers <@ ARRAY['usps', 'ups', 'fedex'])
);

INSERT INTO public.shipping_settings (id) VALUES (TRUE) ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS shipping_settings_updated_at ON public.shipping_settings;
CREATE TRIGGER shipping_settings_updated_at
  BEFORE UPDATE ON public.shipping_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Box sizes used to pack an order (smallest box that fits the total weight).
CREATE TABLE IF NOT EXISTS public.shipping_boxes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL CHECK (LENGTH(TRIM(name)) BETWEEN 1 AND 80),
  length NUMERIC(10, 2) NOT NULL CHECK (length > 0),
  width NUMERIC(10, 2) NOT NULL CHECK (width > 0),
  height NUMERIC(10, 2) NOT NULL CHECK (height > 0),
  distance_unit TEXT NOT NULL DEFAULT 'in' CHECK (distance_unit IN ('in', 'cm')),
  max_weight NUMERIC(10, 3) NOT NULL CHECK (max_weight > 0),
  empty_weight NUMERIC(10, 3) NOT NULL DEFAULT 0 CHECK (empty_weight >= 0),
  weight_unit TEXT NOT NULL DEFAULT 'lb' CHECK (weight_unit IN ('lb', 'oz', 'kg', 'g')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT shipping_boxes_weight_check CHECK (empty_weight < max_weight)
);

DROP TRIGGER IF EXISTS shipping_boxes_updated_at ON public.shipping_boxes;
CREATE TRIGGER shipping_boxes_updated_at
  BEFORE UPDATE ON public.shipping_boxes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. RATE QUOTES (written by the shipping-rates Edge Function)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shipping_quotes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  cart_signature TEXT NOT NULL,
  address_signature TEXT NOT NULL,
  address_to JSONB NOT NULL,
  parcels JSONB NOT NULL,
  shippo_shipment_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS shipping_quotes_created_at_idx ON public.shipping_quotes (created_at);

CREATE TABLE IF NOT EXISTS public.shipping_rates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  quote_id UUID NOT NULL REFERENCES public.shipping_quotes(id) ON DELETE CASCADE,
  shippo_rate_id TEXT NOT NULL,
  carrier TEXT NOT NULL,           -- usps | ups | fedex
  carrier_name TEXT NOT NULL,      -- provider name as returned by Shippo
  service_name TEXT NOT NULL,
  servicelevel_token TEXT NOT NULL,
  amount_cents INT NOT NULL CHECK (amount_cents >= 0),
  currency TEXT NOT NULL,
  estimated_days INT,
  duration_terms TEXT,
  arrives_by TEXT,
  carrier_logo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS shipping_rates_quote_id_idx ON public.shipping_rates (quote_id);

-- ----------------------------------------------------------------------------
-- 4. ORDERS: payment / shipping state
-- ----------------------------------------------------------------------------
ALTER TABLE public.orders
  ALTER COLUMN whatsapp_number_used DROP NOT NULL;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_status_check CHECK (status IN (
    'pending_payment', 'pending_confirmation', 'confirmed', 'processing',
    'shipped', 'delivered', 'cancelled'
  ));

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid',
  ADD COLUMN IF NOT EXISTS shipping_status TEXT NOT NULL DEFAULT 'not_started',
  ADD COLUMN IF NOT EXISTS promo_code TEXT,
  ADD COLUMN IF NOT EXISTS shipping_rate_id UUID REFERENCES public.shipping_rates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS shipping_carrier TEXT,
  ADD COLUMN IF NOT EXISTS shipping_service TEXT,
  ADD COLUMN IF NOT EXISTS stripe_checkout_session_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS stripe_payment_intent_id TEXT,
  ADD COLUMN IF NOT EXISTS checkout_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_status_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_status_check CHECK (payment_status IN (
    'unpaid', 'processing', 'paid', 'failed', 'expired', 'refunded', 'partially_refunded'
  ));

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_shipping_status_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_shipping_status_check CHECK (shipping_status IN (
    'not_started', 'purchasing', 'label_created', 'pre_transit', 'in_transit',
    'out_for_delivery', 'delivered', 'exception', 'failed_delivery', 'returned',
    'cancelled', 'action_required', 'needs_review'
  ));

-- Orders created before this migration were settled outside the site.
UPDATE public.orders
SET payment_status = 'paid'
WHERE payment_status = 'unpaid'
  AND status IN ('confirmed', 'processing', 'shipped', 'delivered');

CREATE INDEX IF NOT EXISTS orders_payment_status_idx ON public.orders (payment_status);
CREATE INDEX IF NOT EXISTS orders_shipping_status_idx ON public.orders (shipping_status);

-- ----------------------------------------------------------------------------
-- 5. PAYMENTS AND REFUNDS (no card data is ever stored)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'stripe',
  stripe_checkout_session_id TEXT NOT NULL UNIQUE,
  stripe_payment_intent_id TEXT,
  amount_cents INT NOT NULL CHECK (amount_cents >= 0),
  tax_cents INT NOT NULL DEFAULT 0 CHECK (tax_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending', 'processing', 'paid', 'failed', 'expired', 'refunded', 'partially_refunded'
  )),
  payment_method_type TEXT,
  refunded_cents INT NOT NULL DEFAULT 0 CHECK (refunded_cents >= 0),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS payments_order_id_idx ON public.payments (order_id);
CREATE INDEX IF NOT EXISTS payments_payment_intent_idx ON public.payments (stripe_payment_intent_id);

DROP TRIGGER IF EXISTS payments_updated_at ON public.payments;
CREATE TRIGGER payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.refunds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  stripe_refund_id TEXT NOT NULL UNIQUE,
  amount_cents INT NOT NULL CHECK (amount_cents > 0),
  status TEXT NOT NULL,
  reason TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS refunds_payment_id_idx ON public.refunds (payment_id);

-- ----------------------------------------------------------------------------
-- 6. SHIPMENTS AND TRACKING
-- One shipment per order: the UNIQUE(order_id) row is the lock that prevents
-- buying two labels for the same order.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shipments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'purchasing' CHECK (status IN (
    'purchasing', 'label_created', 'pre_transit', 'in_transit', 'out_for_delivery',
    'delivered', 'exception', 'failed_delivery', 'returned', 'voided',
    'failed', 'needs_review'
  )),
  carrier TEXT,
  service_name TEXT,
  shippo_rate_id TEXT,
  shippo_transaction_id TEXT UNIQUE,
  tracking_number TEXT,
  tracking_url TEXT,
  label_url TEXT,
  cost_cents INT CHECK (cost_cents IS NULL OR cost_cents >= 0),
  charged_cents INT CHECK (charged_cents IS NULL OR charged_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  attempts INT NOT NULL DEFAULT 0,
  last_error TEXT,
  eta TIMESTAMPTZ,
  purchase_started_at TIMESTAMPTZ,
  purchased_at TIMESTAMPTZ,
  shipped_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS shipments_status_idx ON public.shipments (status);
CREATE INDEX IF NOT EXISTS shipments_tracking_idx ON public.shipments (carrier, tracking_number);

DROP TRIGGER IF EXISTS shipments_updated_at ON public.shipments;
CREATE TRIGGER shipments_updated_at
  BEFORE UPDATE ON public.shipments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.tracking_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  shipment_id UUID NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL,
  status TEXT NOT NULL,
  substatus TEXT,
  description TEXT,
  location TEXT,
  event_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT tracking_events_unique UNIQUE (shipment_id, event_key)
);

CREATE INDEX IF NOT EXISTS tracking_events_shipment_idx ON public.tracking_events (shipment_id, event_date DESC);

-- ----------------------------------------------------------------------------
-- 7. WEBHOOK EVENTS (deduplication + audit trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.webhook_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider TEXT NOT NULL CHECK (provider IN ('stripe', 'shippo')),
  external_event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  processing_status TEXT NOT NULL DEFAULT 'processing'
    CHECK (processing_status IN ('processing', 'processed', 'failed', 'ignored')),
  attempts INT NOT NULL DEFAULT 1,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ,
  CONSTRAINT webhook_events_unique UNIQUE (provider, external_event_id)
);

-- ----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY
-- Writes to all these tables go through the Edge Functions (service role,
-- which bypasses RLS). Browsers only get read access where it makes sense.
-- ----------------------------------------------------------------------------
ALTER TABLE public.shipping_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_boxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracking_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;

-- Admin: settings and boxes are editable from the dashboard.
DROP POLICY IF EXISTS "Admin manage shipping settings" ON public.shipping_settings;
CREATE POLICY "Admin manage shipping settings" ON public.shipping_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin manage shipping boxes" ON public.shipping_boxes;
CREATE POLICY "Admin manage shipping boxes" ON public.shipping_boxes
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Admin: read-only on financial / logistics records (changes go through
-- the admin-shipping Edge Function so they are validated and logged).
DROP POLICY IF EXISTS "Admin read shipping quotes" ON public.shipping_quotes;
CREATE POLICY "Admin read shipping quotes" ON public.shipping_quotes FOR SELECT USING (public.is_admin());
DROP POLICY IF EXISTS "Admin read shipping rates" ON public.shipping_rates;
CREATE POLICY "Admin read shipping rates" ON public.shipping_rates FOR SELECT USING (public.is_admin());
DROP POLICY IF EXISTS "Admin read payments" ON public.payments;
CREATE POLICY "Admin read payments" ON public.payments FOR SELECT USING (public.is_admin());
DROP POLICY IF EXISTS "Admin read refunds" ON public.refunds;
CREATE POLICY "Admin read refunds" ON public.refunds FOR SELECT USING (public.is_admin());
DROP POLICY IF EXISTS "Admin read shipments" ON public.shipments;
CREATE POLICY "Admin read shipments" ON public.shipments FOR SELECT USING (public.is_admin());
DROP POLICY IF EXISTS "Admin read tracking events" ON public.tracking_events;
CREATE POLICY "Admin read tracking events" ON public.tracking_events FOR SELECT USING (public.is_admin());
DROP POLICY IF EXISTS "Admin read webhook events" ON public.webhook_events;
CREATE POLICY "Admin read webhook events" ON public.webhook_events FOR SELECT USING (public.is_admin());

-- Customers: no direct access to shipments (they hold label cost, label
-- URL and internal errors). They read their tracking through
-- get_my_order_tracking() below, which only returns customer-safe fields.
DROP POLICY IF EXISTS "Customers read own shipments" ON public.shipments;
DROP POLICY IF EXISTS "Customers read own tracking events" ON public.tracking_events;

CREATE OR REPLACE FUNCTION public.get_my_order_tracking(p_order_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'status', s.status,
    'carrier', s.carrier,
    'service_name', s.service_name,
    'tracking_number', s.tracking_number,
    'tracking_url', s.tracking_url,
    'eta', s.eta,
    'shipped_at', s.shipped_at,
    'delivered_at', s.delivered_at,
    'events', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', e.id, 'status', e.status, 'description', e.description,
        'location', e.location, 'event_date', e.event_date
      ) ORDER BY e.event_date DESC NULLS LAST)
      FROM public.tracking_events e WHERE e.shipment_id = s.id
    ), '[]'::jsonb)
  )
  FROM public.shipments s
  JOIN public.orders o ON o.id = s.order_id
  WHERE s.order_id = p_order_id
    AND o.user_id = auth.uid()
    AND s.status NOT IN ('purchasing', 'failed', 'needs_review', 'voided');
$$;

REVOKE ALL ON FUNCTION public.get_my_order_tracking(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_order_tracking(UUID) TO authenticated;

-- Table privileges: nothing for anonymous visitors; RLS filters the rest.
REVOKE ALL ON public.shipping_settings, public.shipping_boxes, public.shipping_quotes,
  public.shipping_rates, public.payments, public.refunds, public.shipments,
  public.tracking_events, public.webhook_events FROM anon;

REVOKE INSERT, UPDATE, DELETE ON public.shipping_quotes, public.shipping_rates,
  public.payments, public.refunds, public.shipments, public.tracking_events,
  public.webhook_events FROM authenticated;

GRANT SELECT ON public.shipping_quotes, public.shipping_rates, public.payments,
  public.refunds, public.shipments, public.tracking_events, public.webhook_events
  TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipping_settings, public.shipping_boxes
  TO authenticated;

-- ----------------------------------------------------------------------------
-- 9. RETIRE THE BROWSER-SIDE ORDER RPCs (WhatsApp flow)
-- Kept in the database for history, but nobody can call them any more:
-- an order now only exists through a Stripe Checkout started by the server.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regprocedure('public.create_public_order(jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.create_public_order(JSONB) FROM PUBLIC, anon, authenticated;
  END IF;
  IF to_regprocedure('public.create_public_orders_by_section(jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.create_public_orders_by_section(JSONB) FROM PUBLIC, anon, authenticated;
  END IF;
  IF to_regprocedure('public.mark_order_whatsapp_opened(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.mark_order_whatsapp_opened(UUID) FROM PUBLIC, anon, authenticated;
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 10. CREATE A CHECKOUT ORDER (service_role only)
-- Same certification as the former public RPC: prices, stock and promotion
-- are computed here from the database, never taken from the browser. Stock is
-- reserved now and given back by release_unpaid_order if payment never
-- completes.
--
-- payload = {
--   items: [{product_id, variant_id, quantity}],
--   customer: {first_name, last_name, phone, email, address_line1, ...},
--   language, promo_code, user_id,
--   shipping: {rate_id, amount_cents, carrier, service}
-- }
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_checkout_order(payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_items JSONB := COALESCE(payload->'items', '[]'::JSONB);
  v_customer JSONB := COALESCE(payload->'customer', '{}'::JSONB);
  v_shipping JSONB := COALESCE(payload->'shipping', '{}'::JSONB);
  v_language TEXT := COALESCE(NULLIF(TRIM(payload->>'language'), ''), 'en');
  v_promo_code TEXT := NULLIF(UPPER(TRIM(COALESCE(payload->>'promo_code', ''))), '');
  v_user_id UUID := NULLIF(payload->>'user_id', '')::UUID;

  v_item JSONB;
  v_lines JSONB := '[]'::JSONB;
  v_product public.products%ROWTYPE;
  v_variant public.product_variants%ROWTYPE;
  v_types TEXT[] := ARRAY[]::TEXT[];

  v_qty INT;
  v_unit INT;
  v_subtotal INT := 0;
  v_discount INT := 0;
  v_shipping_cents INT;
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
  v_shipping_snapshot JSONB;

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

  v_shipping_cents := COALESCE((v_shipping->>'amount_cents')::INT, -1);
  IF v_shipping_cents < 0 OR NULLIF(v_shipping->>'rate_id', '') IS NULL THEN
    RAISE EXCEPTION 'A shipping method is required' USING ERRCODE = '22023';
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
  IF v_email IS NULL OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'A valid email address is required' USING ERRCODE = '22023';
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
    IF NOT v_product.track_inventory AND NOT v_product.is_in_stock THEN
      RAISE EXCEPTION 'Product is out of stock: %', v_product.name_en USING ERRCODE = '22023';
    END IF;

    v_types := array_append(v_types, v_product.product_type);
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

    UPDATE public.promotions SET usage_count = usage_count + 1 WHERE id = v_promo.id;
  END IF;

  -- Tax is added by Stripe Tax at payment time; the paid total replaces this.
  v_total := GREATEST(0, v_subtotal - v_discount) + v_shipping_cents;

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

  v_shipping_snapshot := jsonb_build_object(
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

  -- ---- Persist order (awaiting payment) ------------------------------------
  INSERT INTO public.orders (
    id, order_number, customer_id, user_id, customer_name, customer_email, customer_phone,
    shipping_address, subtotal_cents, discount_cents, estimated_shipping_cents,
    estimated_tax_cents, estimated_total_cents, currency, status, payment_status,
    shipping_status, notes_customer, language_used, order_type, promo_code,
    shipping_rate_id, shipping_carrier, shipping_service
  ) VALUES (
    v_order_id, v_order_number, v_customer_id, v_user_id, v_name, v_email, v_phone,
    v_shipping_snapshot, v_subtotal, v_discount, v_shipping_cents,
    0, v_total, 'USD', 'pending_payment', 'unpaid',
    'not_started', v_notes, v_language,
    CASE WHEN array_length(ARRAY(SELECT DISTINCT unnest(v_types)), 1) = 1 THEN v_types[1] ELSE NULL END,
    CASE WHEN v_promo_code IS NOT NULL THEN v_promo.code ELSE NULL END,
    (v_shipping->>'rate_id')::UUID,
    NULLIF(v_shipping->>'carrier', ''),
    NULLIF(v_shipping->>'service', '')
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

  INSERT INTO public.order_status_history (order_id, previous_status, new_status, changed_by, comment)
  VALUES (v_order_id, NULL, 'pending_payment', v_user_id, 'Checkout started, awaiting payment');

  SELECT to_jsonb(o) || jsonb_build_object(
    'items', COALESCE(
      (SELECT jsonb_agg(to_jsonb(oi) ORDER BY oi.created_at) FROM public.order_items oi WHERE oi.order_id = o.id),
      '[]'::JSONB
    )
  ) INTO v_result
  FROM public.orders o
  WHERE o.id = v_order_id;

  RETURN v_result;
END;
$function$;

-- ----------------------------------------------------------------------------
-- 11. RELEASE AN UNPAID ORDER (expired / failed / abandoned checkout)
-- Gives the reserved stock and the promo usage back. Idempotent: only acts on
-- orders still waiting for payment.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.release_unpaid_order(p_order_id UUID, p_payment_status TEXT, p_comment TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_item public.order_items%ROWTYPE;
BEGIN
  IF p_payment_status NOT IN ('failed', 'expired') THEN
    RAISE EXCEPTION 'Invalid payment status' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.status <> 'pending_payment' OR v_order.payment_status = 'paid' THEN
    RETURN FALSE;
  END IF;

  FOR v_item IN SELECT * FROM public.order_items WHERE order_id = p_order_id LOOP
    IF v_item.variant_id IS NOT NULL THEN
      UPDATE public.product_variants pv
      SET stock_quantity = pv.stock_quantity + v_item.quantity
      FROM public.products p
      WHERE pv.id = v_item.variant_id AND p.id = pv.product_id AND p.track_inventory = TRUE;
    ELSIF v_item.product_id IS NOT NULL THEN
      UPDATE public.products
      SET stock_quantity = stock_quantity + v_item.quantity
      WHERE id = v_item.product_id AND track_inventory = TRUE;
    END IF;
  END LOOP;

  IF v_order.promo_code IS NOT NULL THEN
    UPDATE public.promotions
    SET usage_count = GREATEST(0, usage_count - 1)
    WHERE UPPER(code) = UPPER(v_order.promo_code);
  END IF;

  UPDATE public.orders
  SET status = 'cancelled', payment_status = p_payment_status, updated_at = NOW()
  WHERE id = p_order_id;

  UPDATE public.payments
  SET status = p_payment_status
  WHERE order_id = p_order_id AND status IN ('pending', 'processing');

  INSERT INTO public.order_status_history (order_id, previous_status, new_status, changed_by, comment)
  VALUES (p_order_id, v_order.status, 'cancelled', NULL, p_comment);

  RETURN TRUE;
END;
$$;

-- ----------------------------------------------------------------------------
-- 12. RECORD A CONFIRMED PAYMENT (from the verified Stripe webhook)
-- Returns TRUE only the first time an order becomes paid, so the label is
-- bought once even if Stripe delivers the event several times.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_order_payment(
  p_order_id UUID,
  p_session_id TEXT,
  p_payment_intent_id TEXT,
  p_amount_total INT,
  p_tax_cents INT,
  p_currency TEXT,
  p_payment_method_type TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_expected INT;
  v_mismatch BOOLEAN;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = '22023';
  END IF;
  IF v_order.stripe_checkout_session_id IS DISTINCT FROM p_session_id THEN
    RAISE EXCEPTION 'Checkout session does not match the order' USING ERRCODE = '22023';
  END IF;
  IF v_order.payment_status IN ('paid', 'refunded', 'partially_refunded') THEN
    RETURN FALSE;
  END IF;

  -- Products - discount + shipping certified at order creation, plus tax.
  v_expected := GREATEST(0, v_order.subtotal_cents - v_order.discount_cents)
    + v_order.estimated_shipping_cents + COALESCE(p_tax_cents, 0);
  -- The money is already collected: record it in any case, but never ship an
  -- order whose paid amount differs from the certified one.
  v_mismatch := p_amount_total <> v_expected;

  UPDATE public.orders SET
    payment_status = 'paid',
    status = CASE WHEN status = 'pending_payment' THEN 'confirmed' ELSE status END,
    stripe_payment_intent_id = p_payment_intent_id,
    estimated_tax_cents = COALESCE(p_tax_cents, 0),
    estimated_total_cents = p_amount_total,
    paid_at = NOW(),
    shipping_status = CASE WHEN v_mismatch THEN 'action_required' ELSE shipping_status END,
    updated_at = NOW()
  WHERE id = p_order_id;

  UPDATE public.payments SET
    status = 'paid',
    stripe_payment_intent_id = p_payment_intent_id,
    amount_cents = p_amount_total,
    tax_cents = COALESCE(p_tax_cents, 0),
    currency = UPPER(COALESCE(p_currency, 'usd')),
    payment_method_type = p_payment_method_type,
    paid_at = NOW()
  WHERE stripe_checkout_session_id = p_session_id;

  INSERT INTO public.order_status_history (order_id, previous_status, new_status, changed_by, comment)
  VALUES (
    p_order_id, v_order.status,
    CASE WHEN v_order.status = 'pending_payment' THEN 'confirmed' ELSE v_order.status END,
    NULL,
    CASE
      WHEN v_mismatch THEN FORMAT(
        'Paid amount %s cents differs from the expected %s cents: review before shipping',
        p_amount_total, v_expected)
      WHEN v_order.status = 'cancelled'
        THEN 'Payment received for a cancelled order: review and refund if needed'
      ELSE 'Payment confirmed by Stripe' END
  );

  -- Neither a cancelled order nor an amount mismatch may trigger shipping.
  RETURN v_order.status <> 'cancelled' AND NOT v_mismatch;
END;
$$;

-- ----------------------------------------------------------------------------
-- 13. CLAIM THE RIGHT TO BUY A LABEL (idempotency lock)
-- Returns the shipment id when the caller may buy the label now, NULL when a
-- label is already bought or being bought. A purchase whose outcome is
-- unknown ('needs_review') is never retried automatically.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_shipment_purchase(p_order_id UUID, p_allow_retry BOOLEAN)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_shipment_id UUID;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.payment_status <> 'paid' OR v_order.status = 'cancelled' THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.shipments (order_id, status, attempts, purchase_started_at, charged_cents, currency)
  VALUES (p_order_id, 'purchasing', 1, NOW(), v_order.estimated_shipping_cents, v_order.currency)
  ON CONFLICT (order_id) DO NOTHING
  RETURNING id INTO v_shipment_id;

  IF v_shipment_id IS NULL AND p_allow_retry THEN
    UPDATE public.shipments
    SET status = 'purchasing', attempts = attempts + 1, purchase_started_at = NOW(), last_error = NULL
    WHERE order_id = p_order_id AND status IN ('failed', 'voided')
    RETURNING id INTO v_shipment_id;
  END IF;

  IF v_shipment_id IS NOT NULL THEN
    UPDATE public.orders SET shipping_status = 'purchasing', updated_at = NOW() WHERE id = p_order_id;
  END IF;

  RETURN v_shipment_id;
END;
$$;

-- Server-only functions.
REVOKE ALL ON FUNCTION public.create_checkout_order(JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_unpaid_order(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_order_payment(UUID, TEXT, TEXT, INT, INT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_shipment_purchase(UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_checkout_order(JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_unpaid_order(UUID, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_order_payment(UUID, TEXT, TEXT, INT, INT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_shipment_purchase(UUID, BOOLEAN) TO service_role;
