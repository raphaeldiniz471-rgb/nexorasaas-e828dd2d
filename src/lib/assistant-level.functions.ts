import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  ASSISTANT_LEVELS,
  clampAssistantLevel,
  isAssistantLevel,
  maxLevelForPlan,
  type AssistantLevel,
} from "@/lib/assistant/levels";

export type AssistantLevelState = {
  selected: AssistantLevel;
  effective: AssistantLevel;
  maximum: AssistantLevel;
  allowed: AssistantLevel[];
  plan: "free" | "pro" | "pro_plus";
};

export async function resolveAssistantLevelState(userId: string): Promise<AssistantLevelState> {
  const { getBillingState } = await import("@/lib/entitlements.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [billing, profile] = await Promise.all([
    getBillingState(userId),
    supabaseAdmin.from("profiles").select("assistant_level").eq("id", userId).maybeSingle(),
  ]);
  const selected = isAssistantLevel(profile.data?.assistant_level) ? profile.data.assistant_level : "simple";
  const maximum = maxLevelForPlan(billing.plan, billing.planSource === "owner");
  const effective = clampAssistantLevel(selected, maximum);
  const allowed = ASSISTANT_LEVELS.filter((level) => clampAssistantLevel(level, maximum) === level);
  return { selected, effective, maximum, allowed, plan: billing.plan };
}

export const getAssistantLevelState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => resolveAssistantLevelState(context.userId));

export const setAssistantLevel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ level: z.enum(ASSISTANT_LEVELS) }).parse(input))
  .handler(async ({ context, data }) => {
    const state = await resolveAssistantLevelState(context.userId);
    if (!state.allowed.includes(data.level)) {
      throw new Response("Este nível requer um plano superior.", { status: 403 });
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("profiles").update({ assistant_level: data.level }).eq("id", context.userId);
    if (error) throw new Error("Não foi possível alterar o nível agora.");
    await context.supabase.from("assistant_activity").insert({
      user_id: context.userId,
      action: "change_assistant_level",
      entity: "assistant",
      summary: `Alterou o nível do Assistente para ${data.level}`,
      result: "ok",
      details: { previous: state.selected, current: data.level },
    });
    return resolveAssistantLevelState(context.userId);
  });