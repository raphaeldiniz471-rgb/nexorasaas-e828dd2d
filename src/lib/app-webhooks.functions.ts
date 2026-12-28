/** Dono: configurar webhook, testar e mudar status (com evento). RLS valida dono em cada passo. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isSafeWebhookUrl } from "./app-webhooks";

type Ctx = { supabase: { from: (t: string) => any } };
const P = z.object({ projectId: z.string().uuid() });
async function own(ctx: Ctx, id: string) {
  const { data } = await ctx.supabase.from("ai_builder_projects").select("id").eq("id", id).maybeSingle();
  if (!data) throw new Error("Projeto não encontrado");
}

export const saveWebhook = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => P.extend({ url: z.string().trim().max(500), enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = (context as unknown as Ctx).supabase;
    await own(context as never, data.projectId);
    if (!data.url) { await sb.from("nx_app_webhooks").delete().eq("project_id", data.projectId); return { ok: true }; }
    if (!isSafeWebhookUrl(data.url)) return { ok: false, error: "Use um endereço https público (ex.: n8n, Make, Zapier)." };
    const { data: cur } = await sb.from("nx_app_webhooks").select("secret").eq("project_id", data.projectId).maybeSingle();
    const secret = cur?.secret ?? "whsec_" + Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
    const { error } = await sb.from("nx_app_webhooks").upsert({ project_id: data.projectId, url: data.url, secret, enabled: data.enabled, updated_at: new Date().toISOString() });
    return error ? { ok: false, error: "Não foi possível salvar." } : { ok: true };
  });

export const testWebhook = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => P.parse(d))
  .handler(async ({ data, context }) => {
    await own(context as never, data.projectId);
    const { dispatchAppWebhook } = await import("./app-webhooks.server");
    return dispatchAppWebhook(data.projectId, "webhook.test", { message: "Teste da Nexora" }, { force: true });
  });

export const setAppStatus = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => P.extend({ kind: z.enum(["order", "booking"]), id: z.string().uuid(), status: z.enum(["pago", "concluido", "cancelado", "faltou"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = (context as unknown as Ctx).supabase;
    const table = data.kind === "order" ? "nx_app_tab_orders" : "nx_app_bookings";
    const { data: row, error } = await sb.from(table).update({ status: data.status }).eq("id", data.id).eq("project_id", data.projectId).select("*").maybeSingle();
    if (error || !row) return { ok: false };
    const { dispatchAppWebhook } = await import("./app-webhooks.server");
    const { ip: _ip, ...safe } = row as Record<string, unknown>;
    await dispatchAppWebhook(data.projectId, data.kind === "order" ? "order.status_updated" : "booking.status_updated", safe);
    return { ok: true };
  });
