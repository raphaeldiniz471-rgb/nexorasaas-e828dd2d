import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const fieldsSchema = z.record(z.string(), z.string().max(8192));
const projectIdSchema = z.string().uuid();

export const listUserApiKeys = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { projectId: string }) => z.object({ projectId: projectIdSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("user_api_keys")
      .select("id,provider,label,status,last_tested_at,created_at,project_id")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const getUserApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    // Never return raw field values. Fetch safe columns via user client (RLS-protected),
    // then load masked preview via SECURITY DEFINER RPC.
    const { data: row, error } = await context.supabase
      .from("user_api_keys")
      .select("id,provider,label,status,last_tested_at,created_at,project_id,user_id")
      .eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;
    const { data: masked } = await context.supabase.rpc("user_api_keys_get_masked" as never, { _id: data.id } as never);
    return { ...row, fields_preview: (masked ?? {}) as Record<string, string> };
  });

export const saveUserApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { projectId: string; provider: string; label?: string; fields: Record<string,string> }) =>
    z.object({
      projectId: projectIdSchema,
      provider: z.string().min(1).max(64),
      label: z.string().max(120).optional(),
      fields: fieldsSchema,
    }).parse(d))
  .handler(async ({ data, context }) => {
    // Ownership check
    const { data: proj, error: pErr } = await context.supabase
      .from("ai_builder_projects").select("id").eq("id", data.projectId).maybeSingle();
    if (pErr) throw new Error(pErr.message);
    if (!proj) throw new Error("Projeto não encontrado");

    const label = data.label ?? "default";
    // Upsert via select+update/insert to leverage partial unique index
    const { data: existing } = await context.supabase
      .from("user_api_keys").select("id")
      .eq("user_id", context.userId)
      .eq("project_id", data.projectId)
      .eq("provider", data.provider)
      .eq("label", label).maybeSingle();

    if (existing?.id) {
      const { error } = await context.supabase.from("user_api_keys")
        .update({ fields: data.fields, status: "saved" }).eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await context.supabase.from("user_api_keys").insert({
        user_id: context.userId,
        project_id: data.projectId,
        provider: data.provider,
        label,
        fields: data.fields,
        status: "saved",
      });
      if (error) throw new Error(error.message);
    }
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
  .inputValidator((d: { projectId: string; provider?: string; limit?: number }) =>
    z.object({ projectId: projectIdSchema, provider: z.string().optional(), limit: z.number().int().min(1).max(50).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("connector_logs").select("*")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false }).limit(data.limit ?? 20);
    if (data.provider) q = q.eq("provider", data.provider);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const testConnector = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { projectId: string; provider: string; fields: Record<string,string> }) =>
    z.object({ projectId: projectIdSchema, provider: z.string().min(1).max(64), fields: fieldsSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const start = Date.now();
    let status: "ok" | "fail" = "ok";
    let message = "Credenciais salvas e validadas.";

    // SSRF guard: block private / loopback / link-local / unspecified targets.
    const isBlockedHost = (host: string): boolean => {
      const h = host.toLowerCase().replace(/^\[|\]$/g, "");
      if (!h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".internal") || h.endsWith(".local")) return true;
      // IPv6 loopback / unspecified / link-local / unique-local
      if (h === "::1" || h === "::" || h.startsWith("fe80:") || h.startsWith("fc") || h.startsWith("fd")) return true;
      // IPv4
      const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
      if (m) {
        const [a, b] = [Number(m[1]), Number(m[2])];
        if (a === 10) return true;
        if (a === 127) return true;
        if (a === 0) return true;
        if (a === 169 && b === 254) return true; // link-local incl. AWS IMDS
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && b === 168) return true;
        if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
        if (a >= 224) return true; // multicast / reserved
      }
      return false;
    };

    try {
      const url = data.fields.url || data.fields.webhook_url || data.fields.endpoint || data.fields.base_url || data.fields.host;
      if (url && /^https?:\/\//i.test(url)) {
        let parsed: URL | null = null;
        try { parsed = new URL(url); } catch { parsed = null; }
        if (!parsed || (parsed.protocol !== "http:" && parsed.protocol !== "https:")) {
          status = "fail"; message = "URL inválida.";
        } else if (isBlockedHost(parsed.hostname)) {
          status = "fail"; message = "URL não permitida (endereço interno/privado bloqueado).";
        } else {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 5000);
          const res = await fetch(parsed.toString(), { method: "HEAD", signal: ctrl.signal, redirect: "manual" }).catch(() => null);
          clearTimeout(t);
          if (!res || res.status >= 500) { status = "fail"; message = res ? `HTTP ${res.status}` : "Sem resposta"; }
          else message = `HTTP ${res.status} em ${Date.now() - start}ms`;
        }
      } else {
        const hasAnyValue = Object.values(data.fields).some(v => (v ?? "").trim().length > 0);
        if (!hasAnyValue) { status = "fail"; message = "Preencha ao menos um campo."; }
      }
    } catch (e: any) {
      status = "fail"; message = e?.message ?? "Falha desconhecida";
    }

    const latency = Date.now() - start;
    await context.supabase.from("connector_logs").insert({
      user_id: context.userId, project_id: data.projectId, provider: data.provider, action: "test",
      status, message, latency_ms: latency,
    });
    return { ok: status === "ok", status, message, latency };
  });
