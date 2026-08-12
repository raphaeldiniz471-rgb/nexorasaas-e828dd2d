import { test } from "vitest";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
test("dbg", async () => {
  const p = await supabaseAdmin.from("profiles").select("id").limit(1).maybeSingle();
  console.log("profile", JSON.stringify(p.data), JSON.stringify(p.error));
  const b = await supabaseAdmin.from("ai_builder_projects").select("id").eq("id","b1111111-1111-1111-1111-111111111111").maybeSingle();
  console.log("b111", JSON.stringify(b.data));
  const r = await supabaseAdmin.from("ai_builder_projects").upsert({id:"a0000000-0000-0000-0000-000000000000",name:"T",category:"saas",user_id:(p.data as any)?.id,preview_token:"tk-a0"},{onConflict:"id"});
  console.log("ins", JSON.stringify(r.error));
});
