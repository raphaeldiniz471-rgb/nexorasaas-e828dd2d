/** Camada server do Capability Router: contexto do usuário + observabilidade. */
import { routeCapability, type RouterInput, type RouterResult } from "./router";

export async function isOwnerUser(userId: string): Promise<boolean> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId).eq("role", "owner").maybeSingle();
    return !!data;
  } catch {
    return false;
  }
}

export type RouterLog = {
  userId: string | null;
  surface: string;
  input: RouterInput;
  result: RouterResult;
  plan?: string | null;
  tool?: string | null;
  outcome?: string | null;
  error?: string | null;
};

export async function logRouterEvent(e: RouterLog) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("capability_router_events").insert({
      user_id: e.userId,
      surface: e.surface,
      current_module: e.input.area,
      request_text: e.input.text.slice(0, 2000),
      intent: e.result.reason,
      capability_id: e.result.capabilityId,
      recommended_module: e.result.targetModule,
      user_plan: e.plan ?? null,
      user_level: e.input.level ?? null,
      decision: e.result.decision,
      confidence: e.result.confidence,
      tool: e.tool ?? null,
      result: e.outcome ?? (e.result.decision === "executar" ? "forwarded" : "answered"),
      error: e.error ?? null,
      block_reason: e.result.decision === "executar" ? null : e.result.reason,
    });
  } catch (err) {
    console.warn("[capability-router] log falhou", (err as Error).message);
  }
}

export async function routeForUser(userId: string, surface: string, input: Omit<RouterInput, "isOwner">) {
  const isOwner = await isOwnerUser(userId);
  const full = { ...input, isOwner };
  const result = routeCapability(full);
  const { buildIntentContract } = await import("@/lib/assistant/intent-contract");
  const contract = buildIntentContract(input.text);
  void logRouterEvent({ userId, surface, input: full, result, tool: contract.required_tool, outcome: `${contract.intent}:${contract.next_action}` });
  return result;
}
