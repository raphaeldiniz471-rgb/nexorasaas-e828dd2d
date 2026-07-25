import { createClient } from "@supabase/supabase-js";
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth:{persistSession:false} });
const { data } = await sb.from("ai_builder_projects").select("*").limit(1);
console.log(Object.keys(data?.[0]??{}));
const { data: e } = await sb.from("saas_entity_defs").select("*").limit(1);
console.log("entity", Object.keys(e?.[0]??{}));
