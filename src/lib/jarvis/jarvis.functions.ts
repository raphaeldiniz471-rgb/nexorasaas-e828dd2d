// Central de APIs do JARVIS: somente administradores. Segredos cifrados (Cofre AES-GCM) e nunca devolvidos ao navegador.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { J_INTEGRATIONS, findJ, maskSecret } from "./catalog";

async function admin(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Acesso restrito a administradores");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}
async function keys(userId: string) {
  const { deriveKeys } = await import("@/lib/vault/crypto");
  return deriveKeys(process.env.NEXORA_VAULT_MASTER_KEY ?? "", `jarvis:${userId}`);
}
const audit = (db: any, owner: string, id: string, action: string, outcome: string) =>
  db.from("jarvis_audit").insert({ owner_id: owner, integration_id: id, action, outcome: outcome.slice(0, 200) });

export const jarvisIsAdmin = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const [{ data }, { data: owner }] = await Promise.all([
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" }),
  ]);
  return { admin: !!data, owner: !!owner };
});

// Panorama geral da Nexora por voz/texto: exclusivo de quem tem o papel de dono em user_roles.
export const ownerPanorama = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ text: z.string().max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: owner } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" });
    if (!owner) return { owner: false, text: "O panorama geral da Nexora é exclusivo do dono da plataforma. Posso mostrar os números da sua conta." };
    const { panoramaWindow, speakPanorama } = await import("./panorama");
    const { readPanorama } = await import("./panorama.server");
    const w = panoramaWindow(data.text, new Date());
    try {
      const p = await readPanorama(w.since, w.until);
      return { owner: true, text: speakPanorama(p, w.label), panorama: p };
    } catch { return { owner: true, text: "Não consegui ler os números da Nexora agora. Tente de novo em instantes." }; }
  });

export const listJarvisIntegrations = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const db = await admin(context);
  const { data: rows } = await db.from("jarvis_integrations").select("integration_id,config,secret_masks,status,last_test_at,last_test_result,last_error").eq("owner_id", context.userId);
  const map = new Map((rows ?? []).map((r: any) => [r.integration_id, r]));
  return J_INTEGRATIONS.map((i) => {
    const r: any = map.get(i.id);
    const envOk = i.envSecret ? !!process.env[i.envSecret] : undefined;
    return { id: i.id, config: r?.config ?? {}, masks: r?.secret_masks ?? {}, status: r?.status ?? (envOk ? "configured" : "not_configured"), lastTestAt: r?.last_test_at ?? null, lastResult: r?.last_test_result ?? null, lastError: r?.last_error ?? null, envOk };
  });
});

export const saveJarvisIntegration = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().max(40), values: z.record(z.string(), z.string().max(12000)) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    const def = findJ(data.id);
    if (!def) throw new Error("Integração desconhecida");
    const { decryptValue, encryptValue } = await import("@/lib/vault/crypto");
    const k = await keys(context.userId);
    const { data: cur } = await db.from("jarvis_integrations").select("config,secrets_sealed,secret_masks").eq("owner_id", context.userId).eq("integration_id", data.id).maybeSingle();
    const config: Record<string, string> = { ...(cur?.config ?? {}) };
    const secrets: Record<string, string> = cur?.secrets_sealed ? ((await decryptValue(k, cur.secrets_sealed)) as any) : {};
    const masks: Record<string, string> = { ...(cur?.secret_masks ?? {}) };
    for (const f of def.fields) {
      const v = data.values[f.key]?.trim();
      if (!v) continue; // vazio = manter o atual
      if (f.secret) { secrets[f.key] = v; masks[f.key] = maskSecret(v); } else config[f.key] = v;
    }
    const sealed = Object.keys(secrets).length ? await encryptValue(k, secrets) : null;
    const { error } = await db.from("jarvis_integrations").upsert({ owner_id: context.userId, integration_id: data.id, config, secrets_sealed: sealed, secret_masks: masks, status: def.auth === "oauth" ? "pending_auth" : "configured", last_error: null, updated_at: new Date().toISOString() }, { onConflict: "owner_id,integration_id" });
    if (error) throw new Error("Falha ao salvar");
    await audit(db, context.userId, data.id, "save", "ok");
    return { ok: true };
  });

export const testJarvisIntegration = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    if (!findJ(data.id)) throw new Error("Integração desconhecida");
    const { decryptValue } = await import("@/lib/vault/crypto");
    const { runTest } = await import("./tests.server");
    const { data: cur } = await db.from("jarvis_integrations").select("config,secrets_sealed").eq("owner_id", context.userId).eq("integration_id", data.id).maybeSingle();
    const sec = cur?.secrets_sealed ? ((await decryptValue(await keys(context.userId), cur.secrets_sealed)) as any) : {};
    let out;
    try { out = await runTest(data.id, cur?.config ?? {}, sec, context); }
    catch (e) { out = { status: "unavailable", result: (e as Error)?.name === "TimeoutError" ? "Tempo esgotado" : "Serviço indisponível" }; }
    const ok = out.status === "connected";
    await db.from("jarvis_integrations").upsert({ owner_id: context.userId, integration_id: data.id, config: cur?.config ?? {}, secrets_sealed: cur?.secrets_sealed ?? null, status: out.status, last_test_at: new Date().toISOString(), last_test_result: out.result, last_error: ok ? null : out.result, updated_at: new Date().toISOString() }, { onConflict: "owner_id,integration_id" });
    await audit(db, context.userId, data.id, "test", out.status);
    return out;
  });

export const disconnectJarvisIntegration = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    await db.from("jarvis_integrations").upsert({ owner_id: context.userId, integration_id: data.id, config: {}, secrets_sealed: null, secret_masks: {}, status: "disconnected", last_error: null, updated_at: new Date().toISOString() }, { onConflict: "owner_id,integration_id" });
    await audit(db, context.userId, data.id, "disconnect", "ok");
    return { ok: true };
  });
