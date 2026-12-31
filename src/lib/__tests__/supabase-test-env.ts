/**
 * Supabase integration tests may only run against a dedicated disposable test project.
 * Never fall back to the application's regular SUPABASE_URL/service-role credentials.
 */
export const hasIsolatedSupabaseTestEnv = Boolean(
  process.env.SUPABASE_TEST_URL && process.env.SUPABASE_TEST_SERVICE_ROLE_KEY,
);

if (hasIsolatedSupabaseTestEnv) {
  process.env.SUPABASE_URL = process.env.SUPABASE_TEST_URL!;
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY!;
}
