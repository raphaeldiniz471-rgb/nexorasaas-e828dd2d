/** Disparo do webhook do dono: 5 s de limite, registro da entrega, nunca lança (pedido/agenda não travam). */
import { buildWebhookBody, isSafeWebhookUrl, signWebhook, type WebhookEvent } from "./app-webhooks";

export async function dispatchAppWebhook(projectId: string, event: WebhookEvent, data: Record<string, unknown>, opts: { force?: boolean } = {}) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: hook } = await supabaseAdmin.from("nx_app_webhooks").select("url,secret,enabled").eq("project_id", projectId).maybeSingle();
    if (!hook || (!hook.enabled && !opts.force)) return { ok: false, skipped: true };
    const t0 = Date.now();
    let status: number | null = null, error: string | null = null;
    if (!isSafeWebhookUrl(hook.url)) error = "URL bloqueada";
    else {
      const body = buildWebhookBody(event, projectId, data);
      const sig = await signWebhook(hook.secret, body, Math.floor(t0 / 1000));
      try {
        const r = await fetch(hook.url, {
          method: "POST", redirect: "manual", signal: AbortSignal.timeout(5000),
          headers: { "Content-Type": "application/json", "User-Agent": "Nexora-Webhooks/1", "X-Nexora-Event": event, "X-Nexora-Signature": sig },
          body,
        });
        status = r.status; if (!r.ok) error = `HTTP ${r.status}`;
      } catch (e) { error = (e as Error).name === "TimeoutError" ? "Tempo esgotado (5 s)" : "Falha de conexão"; }
    }
    const ok = !error;
    await supabaseAdmin.from("nx_app_webhook_deliveries").insert({ project_id: projectId, event, status_code: status, ok, ms: Date.now() - t0, error });
    return { ok, status, error };
  } catch (e) {
    console.error("[app-webhook]", (e as Error).message);
    return { ok: false, error: "erro interno" };
  }
}
