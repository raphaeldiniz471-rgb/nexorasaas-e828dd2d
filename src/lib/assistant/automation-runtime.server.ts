import { ASSISTANT_LEVEL_RANK, isAssistantLevel, type AssistantLevel } from "./levels";

export async function processDueAssistantAutomations(limit = 20) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { runAutomation } = await import("./agent.server");
  const { data, error } = await supabaseAdmin.rpc("assistant_claim_due_automations", { _limit: limit });
  if (error) throw error;
  let succeeded = 0;
  let failed = 0;
  let skipped = 0;
  for (const automation of data ?? []) {
    const { data: effectiveRaw } = await supabaseAdmin.rpc("assistant_effective_level", { _user_id: automation.user_id });
    const effective: AssistantLevel = isAssistantLevel(effectiveRaw) ? effectiveRaw : "simple";
    const required: AssistantLevel = automation.required_level === "plus" ? "plus" : "medium";
    if (ASSISTANT_LEVEL_RANK[effective] < ASSISTANT_LEVEL_RANK[required]) {
      skipped++;
      await supabaseAdmin.from("assistant_automations").update({
        processing_status: "skipped",
        locked_until: null,
        last_run_status: "skipped",
        last_error: "Nível atual não permite esta automação.",
      }).eq("id", automation.id);
      continue;
    }
    const result = await runAutomation(supabaseAdmin, automation.user_id, automation, "schedule", effective);
    if (result.status === "success") succeeded++; else failed++;
  }
  return { checked: data?.length ?? 0, succeeded, failed, skipped };
}