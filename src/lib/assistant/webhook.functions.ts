import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { webhookBindingsSchema } from "./inbound-webhook";

export const inspectAutomationWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ automationId: z.string().uuid() }).strict().parse(d))
  .handler(async ({ data, context }) => {
    const { data: endpoint, error } = await context.supabase.from("assistant_webhook_endpoints")
      .select("id,automation_id,revision,status,bindings,updated_at").eq("automation_id", data.automationId).eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error("Não foi possível consultar a entrada de eventos.");
    if (!endpoint) return { endpoint: null, events: [] };
    const { data: events, error: eventError } = await context.supabase.from("assistant_webhook_events")
      .select("id,status,result_code,received_at,started_at,completed_at").eq("endpoint_id", endpoint.id).eq("user_id", context.userId).order("received_at", { ascending: false }).limit(30);
    if (eventError) throw new Error("Histórico de eventos indisponível.");
    return { endpoint, events: events ?? [] };
  });

export const configureAutomationWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ automationId: z.string().uuid(), updatedAt: z.string().datetime({ offset: true }), secret: z.string().min(32).max(256), bindings: webhookBindingsSchema.default([]), confirmed: z.literal(true) }).strict().parse(d))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase.from("assistant_automations").select("*").eq("id", data.automationId).eq("user_id", context.userId).eq("updated_at", data.updatedAt).maybeSingle();
    if (!row) throw new Error("Automação alterada ou não encontrada. Abra novamente.");
    const { resolveAssistantLevelState } = await import("@/lib/assistant-level.functions");
    if ((await resolveAssistantLevelState(context.userId)).effective !== "plus") throw new Error("Eventos externos exigem o nível Plus.");
    const { assertWebhookAutomation, bindWebhookBody } = await import("./inbound-webhook");
    assertWebhookAutomation(row); bindWebhookBody(row.workflow_def, data.bindings);
    const { validateWorkflowDef } = await import("./workflow.server");
    if ((row.workflow_def as { steps?: unknown[] })?.steps?.length && !validateWorkflowDef(row.workflow_def).ok) throw new Error("Fluxo inválido.");
    const master = process.env["NEXORA_VAULT_MASTER_KEY"];
    if (!master) throw new Error("Proteção de chaves indisponível.");
    const { deriveKeys, encryptValue } = await import("../vault/crypto");
    const ciphertext = await encryptValue(await deriveKeys(master, `${context.userId}:webhook:${row.id}`), data.secret);
    // Ownership was checked with RLS before writing to the server-only secret store.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: id, error } = await supabaseAdmin.rpc("assistant_configure_webhook", { _automation: row.id, _user: context.userId, _version: data.updatedAt, _ciphertext: ciphertext, _bindings: data.bindings });
    if (error || !id) throw new Error("Não foi possível guardar a entrada. A configuração pode ter mudado.");
    return { id };
  });

export const setAutomationWebhookStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ automationId: z.string().uuid(), revision: z.string().uuid(), status: z.enum(["active", "paused"]), confirmed: z.literal(true) }).strict().parse(d))
  .handler(async ({ data, context }) => {
    const { data: owned } = await context.supabase.from("assistant_webhook_endpoints").select("id,revision").eq("automation_id", data.automationId).eq("user_id", context.userId).eq("revision", data.revision).maybeSingle();
    if (!owned) throw new Error("Entrada alterada ou não encontrada.");
    if (data.status === "active") {
      const { resolveAssistantLevelState } = await import("@/lib/assistant-level.functions");
      if ((await resolveAssistantLevelState(context.userId)).effective !== "plus") throw new Error("Eventos externos exigem Plus.");
      const { data: automation } = await context.supabase.from("assistant_automations").select("*").eq("id", data.automationId).eq("user_id", context.userId).eq("status", "active").maybeSingle();
      if (!automation) throw new Error("Ative primeiro a automação após revisar seu fluxo.");
      const { assertWebhookAutomation } = await import("./inbound-webhook");
      assertWebhookAutomation(automation);
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: saved, error } = await supabaseAdmin.from("assistant_webhook_endpoints").update({ status: data.status, updated_at: new Date().toISOString() }).eq("id", owned.id).eq("user_id", context.userId).eq("revision", data.revision).select("id").maybeSingle();
    if (error || !saved) throw new Error("Não foi possível confirmar. Se o fluxo mudou, salve e revise a entrada novamente.");
    return { ok: true };
  });

export const processAutomationWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ automationId: z.string().uuid(), confirmed: z.literal(true) }).strict().parse(d))
  .handler(async ({ data, context }) => {
    const { data: owned } = await context.supabase.from("assistant_webhook_endpoints").select("id").eq("automation_id", data.automationId).eq("user_id", context.userId).maybeSingle();
    if (!owned) throw new Error("Entrada não encontrada.");
    const { resolveAssistantLevelState } = await import("@/lib/assistant-level.functions");
    if ((await resolveAssistantLevelState(context.userId)).effective !== "plus") throw new Error("Eventos externos exigem Plus.");
    const master = process.env["NEXORA_VAULT_MASTER_KEY"];
    if (!master) throw new Error("Proteção de eventos indisponível.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { processInboundWebhook } = await import("./inbound-webhook.server");
    return processInboundWebhook(supabaseAdmin, owned.id, master);
  });