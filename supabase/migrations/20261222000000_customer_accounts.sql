-- ============================================================================
-- CUSTOMER ACCOUNTS
-- Lets shoppers create an account (email + password via Supabase Auth) while
-- guest checkout keeps working. Adds:
--   * orders.user_id, filled automatically when a signed-in customer orders;
--   * customer_addresses, the saved addresses of each account;
--   * profiles.phone plus self-service RPCs (profile update, account deletion);
--   * RLS so a customer only ever sees their own orders and addresses.
-- Purely additive: no existing data is removed or rewritten.
-- ============================================================================

SET search_path = public, extensions;

-- ----------------------------------------------------------------------------
-- 1. PROFILE PHONE
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone TEXT;

-- ----------------------------------------------------------------------------
-- 2. ORDERS LINKED TO AN ACCOUNT
-- ON DELETE SET NULL: deleting an account keeps its orders for bookkeeping.
-- ----------------------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS orders_user_id_created_at_idx
  ON public.orders (user_id, created_at DESC);

-- Orders are only created by SECURITY DEFINER RPCs; auth.uid() still returns
-- the caller there. Attach the order to the caller when it is a customer
-- account, so the order RPCs themselves do not need to change.
CREATE OR REPLACE FUNCTION public.attach_order_to_customer()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.user_id IS NULL AND auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'customer'
  ) THEN
    NEW.user_id := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS orders_attach_customer ON public.orders;
CREATE TRIGGER orders_attach_customer
  BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.attach_order_to_customer();

-- Read-only access to one's own orders. Status changes stay admin-only.
DROP POLICY IF EXISTS "Customers read own orders" ON public.orders;
CREATE POLICY "Customers read own orders" ON public.orders
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Customers read own order items" ON public.order_items;
CREATE POLICY "Customers read own order items" ON public.order_items
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id AND o.user_id = auth.uid()
  ));

-- ----------------------------------------------------------------------------
-- 3. SAVED ADDRESSES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label TEXT,
  first_name TEXT NOT NULL CHECK (LENGTH(TRIM(first_name)) BETWEEN 1 AND 100),
  last_name TEXT NOT NULL CHECK (LENGTH(TRIM(last_name)) BETWEEN 1 AND 100),
  phone TEXT NOT NULL CHECK (LENGTH(regexp_replace(phone, '\D', '', 'g')) >= 10),
  address_line1 TEXT NOT NULL CHECK (LENGTH(TRIM(address_line1)) BETWEEN 1 AND 200),
  address_line2 TEXT CHECK (address_line2 IS NULL OR LENGTH(address_line2) <= 200),
  city TEXT NOT NULL CHECK (LENGTH(TRIM(city)) BETWEEN 1 AND 100),
  state TEXT NOT NULL CHECK (state ~ '^[A-Z]{2}$'),
  zip_code TEXT NOT NULL CHECK (zip_code ~ '^\d{5}(-\d{4})?$'),
  country TEXT NOT NULL DEFAULT 'United States',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS customer_addresses_user_id_idx
  ON public.customer_addresses (user_id);

-- At most one default address per account.
CREATE UNIQUE INDEX IF NOT EXISTS customer_addresses_one_default_idx
  ON public.customer_addresses (user_id) WHERE is_default;

-- Keep "one default" consistent: a new default demotes the previous one.
CREATE OR REPLACE FUNCTION public.customer_addresses_single_default()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.is_default THEN
    UPDATE public.customer_addresses
    SET is_default = FALSE
    WHERE user_id = NEW.user_id AND id <> NEW.id AND is_default;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS customer_addresses_single_default ON public.customer_addresses;
CREATE TRIGGER customer_addresses_single_default
  BEFORE INSERT OR UPDATE OF is_default ON public.customer_addresses
  FOR EACH ROW EXECUTE FUNCTION public.customer_addresses_single_default();

DROP TRIGGER IF EXISTS customer_addresses_updated_at ON public.customer_addresses;
CREATE TRIGGER customer_addresses_updated_at
  BEFORE UPDATE ON public.customer_addresses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers manage own addresses" ON public.customer_addresses;
CREATE POLICY "Customers manage own addresses" ON public.customer_addresses
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admin full access customer_addresses" ON public.customer_addresses;
CREATE POLICY "Admin full access customer_addresses" ON public.customer_addresses
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Guests have no business with saved addresses.
REVOKE ALL ON public.customer_addresses FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customer_addresses TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. SELF-SERVICE PROFILE UPDATE
-- No UPDATE policy on profiles for customers: they must never touch `role`.
-- This RPC only writes the name and phone of the caller's own profile.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_my_profile(p_full_name TEXT, p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_name TEXT := NULLIF(TRIM(COALESCE(p_full_name, '')), '');
  v_phone TEXT := NULLIF(TRIM(COALESCE(p_phone, '')), '');
  v_result JSONB;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF v_name IS NOT NULL AND LENGTH(v_name) > 120 THEN
    RAISE EXCEPTION 'Name is too long' USING ERRCODE = '22023';
  END IF;

  IF v_phone IS NOT NULL AND LENGTH(regexp_replace(v_phone, '\D', '', 'g')) < 10 THEN
    RAISE EXCEPTION 'A valid phone number is required' USING ERRCODE = '22023';
  END IF;

  UPDATE public.profiles
  SET full_name = v_name, phone = v_phone, updated_at = NOW()
  WHERE id = auth.uid()
  RETURNING jsonb_build_object('full_name', full_name, 'phone', phone, 'role', role)
  INTO v_result;

  IF v_result IS NULL THEN
    RAISE EXCEPTION 'Profile not found' USING ERRCODE = '22023';
  END IF;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.update_my_profile(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_my_profile(TEXT, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. SELF-SERVICE ACCOUNT DELETION
-- Deletes the auth user: profile and addresses cascade, orders are kept with
-- user_id set to NULL. Staff and admin accounts cannot delete themselves here.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = v_uid AND role IN ('admin', 'staff')
  ) THEN
    RAISE EXCEPTION 'Staff accounts cannot be deleted from the storefront' USING ERRCODE = '42501';
  END IF;

  DELETE FROM auth.users WHERE id = v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;
