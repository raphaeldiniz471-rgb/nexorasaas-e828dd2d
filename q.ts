import { createClient } from "@supabase/supabase-js";
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth:{persistSession:false} });
for (const t of ["projects","saas_records","saas_entity_defs"]) {
  const { data } = await sb.from(t).select("*").limit(1);
  console.log(t, Object.keys((data?.[0] ?? {})));
}
