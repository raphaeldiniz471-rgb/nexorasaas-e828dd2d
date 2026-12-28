import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveAssistantLevelState } from "@/lib/assistant-level.functions";

const input = z.object({
  messageId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  credentials: z.array(z.object({ username: z.string().max(8192).optional(), secret: z.string().max(8192).optional() }).strict()).min(1).max(10),
  inputs: z.record(z.string().regex(/^[\w-]{1,80}$/), z.string().max(4000)).default({}),
  schedule: z.unknown(),
  confirmed: z.literal(true),
}).strict();

/** Saves the server-held draft; the browser cannot alter destination or method. */
export const saveProtocolAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => input.parse(d))
  .handler(async ({ data, context }) => {
    const { levelAllows } = await import("@/lib/assistant/levels");
    const level = await resolveAssistantLevelState(context.userId);
    if (!levelAllows(level.effective, "external_orchestration")) throw new Error("Integrações externas exigem o nível Plus.");
    const { saveProtocolAutomationForUser } = await import("@/lib/assistant/protocol-synth.server");
    return saveProtocolAutomationForUser({ supabase: context.supabase, userId: context.userId, ...data });
  });

export const inspectProtocolAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).strict().parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("assistant_automations").select("id,status,updated_at,workflow_def,action_payload")
      .eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error("Não foi possível consultar a integração.");
    return row;
  });

/** Tests only an explicitly authorized GET already present in the saved workflow. */
export const testProtocolAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), stepId: z.string().max(80), confirmedReadOnly: z.literal(true) }).strict().parse(d))
  .handler(async ({ data, context }) => {
    const { levelAllows } = await import("./levels");
    if (!levelAllows((await resolveAssistantLevelState(context.userId)).effective, "external_orchestration")) throw new Error("Integrações externas exigem Plus.");
    const { data: row } = await context.supabase.from("assistant_automations").select("workflow_def,action_payload,updated_at")
      .eq("id", data.id).eq("user_id", context.userId).eq("status", "paused").maybeSingle();
    if (!row) throw new Error("Salve e pause a integração antes de testar.");
    const { readTestRequest } = await import("./protocol-synth");
    const request = readTestRequest(row.workflow_def, data.stepId);
    const { executeHttpRequestStep } = await import("./http-request.server");
    try {
      const result = await executeHttpRequestStep({ supabase: context.supabase, userId: context.userId, request, results: new Map() });
      return { ok: true, httpStatus: result.httpStatus, message: "Leitura respondeu com sucesso. Isso não comprova as demais etapas nem que o serviço reconheceu toda a permissão necessária." };
    } catch (error) {
      return { ok: false, httpStatus: null, message: error instanceof Error ? error.message : "Não foi possível testar a leitura." };
    }
  });

export const activateProtocolAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), updatedAt: z.string().max(100), confirmed: z.literal(true) }).strict().parse(d))
  .handler(async ({ data, context }) => {
    const [{ levelAllows }, { validateWorkflowDef }, { computeNextRun }] = await Promise.all([import("./levels"), import("./workflow.server"), import("./agent.server")]);
    const { assertHttpActivation } = await import("./http-request");
    if (!levelAllows((await resolveAssistantLevelState(context.userId)).effective, "external_orchestration")) throw new Error("Integrações externas exigem Plus.");
    const { data: row } = await context.supabase.from("assistant_automations").select("*")
      .eq("id", data.id).eq("user_id", context.userId).eq("status", "paused").eq("updated_at", data.updatedAt).maybeSingle();
    if (!row) throw new Error("Configuração alterada ou em execução. Abra novamente antes de ativar.");
    assertHttpActivation(row, data.updatedAt, data.confirmed);
    if (!validateWorkflowDef(row.workflow_def).ok) throw new Error("Integração inválida.");
    const { data: activated, error } = await context.supabase.from("assistant_automations")
      .update({ status: "active", next_run_at: computeNextRun(row as never), updated_at: new Date().toISOString() })
      .eq("id", data.id).eq("user_id", context.userId).eq("status", "paused").eq("updated_at", data.updatedAt).select("id").maybeSingle();
    if (error || !activated) throw new Error("Não foi possível confirmar a ativação. Confira a integração antes de repetir.");
    return { ok: true };
  });