-- ============================================================================
-- POSTGREST API ROLE GRANTS
-- The tables created by the migrations had no SELECT/INSERT/UPDATE/DELETE
-- privileges for the PostgREST roles, so every request from the storefront or
-- the admin dashboard failed with HTTP 401/403 (only Storage worked).
--
-- RLS remains the effective access-control layer: these grants only make the
-- tables reachable, the policies still decide which rows each role can touch.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public
  TO anon, authenticated, service_role;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public
  TO anon, authenticated, service_role;

-- Keep function execution explicit: create_public_order and
-- mark_order_whatsapp_opened are already granted to anon in their migration.
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;

-- Apply the same grants to any table/sequence/function created later.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO authenticated, service_role;
