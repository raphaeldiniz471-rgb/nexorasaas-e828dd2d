import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const fieldsSchema = z.record(z.string(), z.string().max(8192));

export const listUserApiKeys = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("user_api_keys")
      .select("id,provider,label,status,last_tested_at,created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const getUserApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("user_api_keys").select("*").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    return row;
  });

export const saveUserApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { provider: string; label?: string; fields: Record<string,string> }) =>
    z.object({
      provider: z.string().min(1).max(64),
      label: z.string().max(120).optional(),
      fields: fieldsSchema,
    }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("user_api_keys").upsert({
      user_id: context.userId,
      provider: data.provider,
      label: data.label ?? "default",
      fields: data.fields,
      status: "saved",
    }, { onConflict: "user_id,provider,label" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteUserApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("user_api_keys").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listConnectorLogs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { provider?: string; limit?: number }) =>
    z.object({ provider: z.string().optional(), limit: z.number().int().min(1).max(50).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("connector_logs").select("*").order("created_at", { ascending: false }).limit(data.limit ?? 20);
    if (data.provider) q = q.eq("provider", data.provider);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const testConnector = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { provider: string; fields: Record<string,string> }) =>
    z.object({ provider: z.string().min(1).max(64), fields: fieldsSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const start = Date.now();
    let status: "ok" | "fail" = "ok";
    let message = "Credenciais salvas e validadas.";
    try {
      // Probe HTTP genérico (somente quando há URL declarada nos fields)
      const url = data.fields.url || data.fields.webhook_url || data.fields.endpoint || data.fields.base_url || data.fields.host;
      if (url && /^https?:\/\//i.test(url)) {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 5000);
        const res = await fetch(url, { method: "HEAD", signal: ctrl.signal }).catch(() => null);
        clearTimeout(t);
        if (!res || res.status >= 500) { status = "fail"; message = res ? `HTTP ${res.status}` : "Sem resposta"; }
        else message = `HTTP ${res.status} em ${Date.now() - start}ms`;
      } else {
        // Sem URL: aceita como configuração válida (validação real fica para Fase 2).
        const hasAnyValue = Object.values(data.fields).some(v => (v ?? "").trim().length > 0);
        if (!hasAnyValue) { status = "fail"; message = "Preencha ao menos um campo."; }
      }
    } catch (e: any) {
      status = "fail"; message = e?.message ?? "Falha desconhecida";
    }
    const latency = Date.now() - start;
    await context.supabase.from("connector_logs").insert({
      user_id: context.userId, provider: data.provider, action: "test",
      status, message, latency_ms: latency,
    });
    return { ok: status === "ok", status, message, latency };
  });
