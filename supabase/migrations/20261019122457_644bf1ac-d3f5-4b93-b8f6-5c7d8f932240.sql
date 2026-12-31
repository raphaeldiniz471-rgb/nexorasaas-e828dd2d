-- This legacy Drizzle-owned table is optional in Supabase-only deployments.
-- Preserve the nullable-user adjustment when the table exists; do not block clean resets when it does not.
DO $$
BEGIN
  IF to_regclass('public.nx_app_orders') IS NOT NULL THEN
    ALTER TABLE public.nx_app_orders ALTER COLUMN user_id DROP NOT NULL;
  END IF;
END
$$;
