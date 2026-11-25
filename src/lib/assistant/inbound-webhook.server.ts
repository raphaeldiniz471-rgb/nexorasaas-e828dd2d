import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { decryptValue, deriveKeys, encryptValue, sha256 } from "../vault/crypto";
import { assertWebhookAutomation, bindWebhookBody, parseWebhookPayload, sameWebhookConfig, verifyWebhookSignature, webhookBindingsSchema, webhookConfig, webhookHeadersSchema, WEBHOOK_MAX_BYTES } from "./inbound-webhook";
import { validateWorkflowDef, type WorkflowDef } from "./workflow.server";

type Client = SupabaseClient<Database>;

async function boundedBody(request: Request): Promise<Uint8Array> {
  if (!request.headers.get("content-type")?.split(";")[0]?.trim().match(/^application\/(?:[\w.-]+\+)?json$/i)
    || request.headers.has("content-encoding")) throw new Error("content_type");
  const declared = request.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > WEBHOOK_MAX_BYTES)) throw new Error("body_size");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("body_missing");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => { void reader.cancel().catch(() => undefined); reject(new Error("body_timeout")); }, 5000); });
  const chunks: Uint8Array[] = []; let length = 0;
  try {
    while (true) {
      const part = await Promise.race([reader.read(), timeout]);
      if (part.done) break;
      length += part.value.length;
      if (length > WEBHOOK_MAX_BYTES) { void reader.cancel().catch(() => undefined); throw new Error("body_size"); }
      chunks.push(part.value);
    }
  } finally { if (timer) clearTimeout(timer); }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

/** Private lookup is needed to verify HMAC; no writes occur until verification. */
export async function receiveInboundWebhook(client: Client, endpointId: string, request: Request, master: string): Promise<{ status: number; accepted: boolean }> {
  const headers = webhookHeadersSchema.safeParse({ timestamp: request.headers.get("x-nexora-timestamp"), eventId: request.headers.get("x-nexora-event-id"), signature: request.headers.get("x-nexora-signature") });
  if (!headers.success) return { status: 401, accepted: false };
  const { data: endpoint, error } = await client.from("assistant_webhook_endpoints").select("id,user_id,automation_id,revision,status,secret_ciphertext")
    .eq("id", endpointId).maybeSingle();
  if (error) return { status: 503, accepted: false };
  if (!endpoint) return { status: 401, accepted: false };
  let raw: Uint8Array;
  try { raw = await boundedBody(request); } catch { return { status: 413, accepted: false }; }
  const keys = await deriveKeys(master, `${endpoint.user_id}:webhook:${endpoint.automation_id}`);
  const secret = await decryptValue(keys, endpoint.secret_ciphertext);
  if (typeof secret !== "string" || !await verifyWebhookSignature(secret, headers.data, raw)) return { status: 401, accepted: false };
  if (endpoint.status !== "active") return { status: 409, accepted: false };
  let payload: ReturnType<typeof parseWebhookPayload>;
  try { payload = parseWebhookPayload(raw); } catch { return { status: 400, accepted: false }; }
  const { data: level } = await client.rpc("assistant_effective_level", { _user_id: endpoint.user_id });
  if (level !== "plus") return { status: 403, accepted: false };
  const eventKeys = await deriveKeys(master, `${endpoint.user_id}:webhook-events:${endpoint.id}`);
  const ciphertext = await encryptValue(eventKeys, payload);
  const hash = await sha256(new TextDecoder().decode(raw));
  const { data: result, error: acceptError } = await client.rpc("assistant_accept_webhook", {
    _endpoint: endpoint.id, _revision: endpoint.revision, _key: headers.data.eventId, _hash: hash, _payload: ciphertext,
  });
  if (acceptError || !result || typeof result !== "object" || Array.isArray(result)) return { status: 503, accepted: false };
  const code = result["code"];
  if (code === "accepted" || code === "duplicate") return { status: 202, accepted: true };
  return { status: code === "limited" ? 429 : 409, accepted: false };
}

/** Pending rows may be claimed once; a started/uncertain event is never replayed. */
export async function processInboundWebhook(client: Client, endpointId: string, master: string) {
  const started = Date.now(); let succeeded = 0; let failed = 0;
  for (let count = 0; count < 3 && Date.now() - started < 8000; count++) {
    const { data: events, error } = await client.rpc("assistant_claim_webhook", { _endpoint: endpointId });
    if (error) throw new Error("A fila está indisponível ou a configuração mudou; nenhum evento foi repetido.");
    const event = events?.[0];
    if (!event) break;
    let success = false;
    try {
      const { data: endpoint } = await client.from("assistant_webhook_endpoints").select("id,user_id,automation_id,status,revision,bindings,approved_config").eq("id", endpointId).eq("user_id", event.user_id).maybeSingle();
      if (!endpoint || endpoint.status !== "active" || endpoint.revision !== event.revision) throw new Error("endpoint_changed");
      const { data: automation } = await client.from("assistant_automations").select("*").eq("id", endpoint.automation_id).eq("user_id", event.user_id).eq("status", "active").maybeSingle();
      if (!automation || !sameWebhookConfig(endpoint.approved_config, webhookConfig(automation))) throw new Error("automation_changed");
      assertWebhookAutomation(automation);
      const { data: level } = await client.rpc("assistant_effective_level", { _user_id: event.user_id });
      if (level !== "plus" || !event.payload_ciphertext) throw new Error("event_unavailable");
      const keys = await deriveKeys(master, `${event.user_id}:webhook-events:${endpoint.id}`);
      const decoded = await decryptValue(keys, event.payload_ciphertext);
      const payload = parseWebhookPayload(new TextEncoder().encode(JSON.stringify(decoded)));
      const bound = bindWebhookBody(automation.workflow_def, webhookBindingsSchema.parse(endpoint.bindings), payload);
      const steps = (bound as WorkflowDef | null)?.steps;
      if (steps?.length) {
        if (!validateWorkflowDef(bound).ok) throw new Error("invalid_workflow");
        for (const step of steps) {
          step.retries = 0;
          if (step.http) step.http.timeoutMs = Math.min(step.http.timeoutMs ?? 30000, 5000);
        }
      }
      const { runAutomation } = await import("./agent.server");
      const result = await runAutomation(client, event.user_id, { ...automation, workflow_def: bound }, "webhook", "plus", event.id);
      success = result.status === "success";
    } catch { /* No raw event, provider error or credential enters public telemetry. */ }
    if (!success) {
      // Validation failures also close the entry, not only executor failures.
      await client.from("assistant_webhook_endpoints").update({ status: "paused", updated_at: new Date().toISOString() })
        .eq("id", event.endpoint_id).eq("user_id", event.user_id).eq("revision", event.revision);
    }
    const { error: finishError } = await client.from("assistant_webhook_events").update({
      status: success ? "success" : "error", result_code: success ? "completed" : "review_required",
      completed_at: new Date().toISOString(), payload_ciphertext: null,
    }).eq("id", event.id).eq("user_id", event.user_id).eq("status", "running");
    if (finishError) throw new Error("Resultado não confirmado; confira a execução antes de reativar. O evento não será repetido.");
    if (success) succeeded++; else { failed++; break; }
  }
  return { succeeded, failed };
}