import { test } from "vitest";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
test("dbg", async () => {
  const pid = "a0000000-0000-0000-0000-000000000000";
  const r = await supabaseAdmin.from("project_runtime_states").upsert({ project_id: pid, tenant_id: pid, spec_version: 1, runtime_spec_version: 1 }, { onConflict: "project_id" });
  console.log("upsert", JSON.stringify(r.error));
  const s = await supabaseAdmin.from("project_runtime_states").select("*").eq("project_id", pid).maybeSingle();
  console.log("sel", JSON.stringify(s.data), JSON.stringify(s.error));
});
