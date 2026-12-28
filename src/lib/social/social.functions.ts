import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { nextSocialRun } from "./social";

const platform = z.enum(["tiktok", "instagram", "kwai"]);

export const listSocialOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = context.supabase;
    const [acc, autos, creatives] = await Promise.all([
      sb.from("social_accounts").select("*").eq("user_id", context.userId).order("created_at"),
      sb.from("social_automations").select("*").eq("user_id", context.userId).order("updated_at", { ascending: false }),
      sb.from("assistant_artifacts").select("id,title,filename,mime_type,kind,conversation_id,created_at")
        .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(200),
    ]);
    if (acc.error) throw acc.error;
    if (autos.error) throw autos.error;
    return { accounts: acc.data ?? [], automations: autos.data ?? [], creatives: creatives.data ?? [] };
  });

export const listSocialAutomationEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ automationId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from("social_automation_events").select("*")
      .eq("user_id", context.userId).eq("automation_id", data.automationId).order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    return rows ?? [];
  });

export const addSocialAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ platform, handle: z.string().trim().max(60).default("") }).parse(d))
  .handler(async ({ data, context }) => {
    const clean = data.handle.trim();
    const handle = clean ? (clean.startsWith("@") ? clean : `@${clean}`) : `@${data.platform}`;
    // TikTok/Instagram ficam pendentes até a autorização real via OAuth; Kwai é assistido.
    const status = data.platform === "kwai" ? "manual" : "pending_auth";
    const { data: row, error } = await context.supabase.from("social_accounts")
      .upsert({ user_id: context.userId, platform: data.platform, handle, status }, { onConflict: "user_id,platform,handle" })
      .select("*").single();
    if (error) throw error;
    return row;
  });

export const removeSocialAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("social_accounts").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

const automationInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(80),
  account_ids: z.array(z.string().uuid()).min(1).max(30),
  creative_ids: z.array(z.string().uuid()).min(1).max(500),
  same_config: z.boolean(),
  config: z.record(z.string(), z.record(z.string(), z.string().max(2200))),
  frequency: z.enum(["now", "once", "daily", "weekly", "days"]),
  weekdays: z.array(z.number().int().min(0).max(6)).max(7),
  times: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1).max(12),
  run_at: z.string().nullable().optional(),
  timezone: z.string().default("America/Sao_Paulo"),
  activate: z.boolean().default(true),
});

export const saveSocialAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => automationInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: owned } = await context.supabase.from("social_accounts").select("id").eq("user_id", context.userId).in("id", data.account_ids);
    if ((owned ?? []).length !== data.account_ids.length) throw new Error("Conta inválida.");
    const now = new Date();
    const next = data.frequency === "now" ? now.toISOString() : nextSocialRun(data, now);
    const row = {
      user_id: context.userId, name: data.name, account_ids: data.account_ids, creative_ids: data.creative_ids,
      same_config: data.same_config, config: data.config as never, frequency: data.frequency, weekdays: data.weekdays,
      times: data.times, run_at: data.run_at ? new Date(data.run_at).toISOString() : null, timezone: data.timezone,
      status: data.activate ? "active" : "draft", next_run_at: data.activate ? next : null, updated_at: now.toISOString(),
    };
    const q = data.id
      ? context.supabase.from("social_automations").update(row).eq("id", data.id).eq("user_id", context.userId).select("*").single()
      : context.supabase.from("social_automations").insert(row).select("*").single();
    const { data: saved, error } = await q;
    if (error) throw error;
    const eventType = data.id ? "updated" : data.activate ? "activated" : "created";
    await context.supabase.from("social_automation_events").insert({
      user_id: context.userId,
      automation_id: saved.id,
      event_type: eventType,
      summary: data.id ? "Configuração atualizada" : data.activate ? "Automação criada e ativada" : "Automação criada como rascunho",
      details: { status: saved.status, frequency: saved.frequency },
    });
    if (data.activate && data.frequency === "now") {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { runSocialAutomation } = await import("./executor.server");
      await runSocialAutomation(supabaseAdmin, saved, next!);
    }
    return saved;
  });

export const setSocialAutomationStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["active", "paused"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: a, error } = await context.supabase.from("social_automations").select("*").eq("id", data.id).eq("user_id", context.userId).single();
    if (error) throw error;
    const next = data.status === "active" ? nextSocialRun(a as never) : null;
    const { error: updateError } = await context.supabase.from("social_automations").update({ status: data.status, next_run_at: next, updated_at: new Date().toISOString() }).eq("id", data.id).eq("user_id", context.userId);
    if (updateError) throw updateError;
    await context.supabase.from("social_automation_events").insert({
      user_id: context.userId,
      automation_id: data.id,
      event_type: data.status === "active" ? "activated" : "paused",
      summary: data.status === "active" ? "Automação ativada" : "Automação pausada",
      details: {},
    });
    return { ok: true };
  });

export const deleteSocialAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("social_automations").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

export const listSocialRuns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ automationId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from("social_publish_runs").select("*")
      .eq("user_id", context.userId).eq("automation_id", data.automationId).order("scheduled_for", { ascending: false }).limit(100);
    if (error) throw error;
    return rows ?? [];
  });

export const confirmManualPublish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: run, error } = await context.supabase.from("social_publish_runs").update({ status: "published" })
      .eq("id", data.id).eq("user_id", context.userId).eq("status", "pending_manual").select("id,automation_id,platform");
    if (error) throw error;
    const row = run?.[0];
    if (row) await context.supabase.from("social_automation_events").insert({
      user_id: context.userId,
      automation_id: row.automation_id,
      event_type: "manual_confirmed",
      platform: row.platform,
      summary: `Publicação confirmada no ${row.platform}`,
      details: { run_id: row.id },
    });
    return { ok: true };
  });

export const uploadSocialCreative = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    filename: z.string().trim().min(1).max(200),
    mime_type: z.string().regex(/^(video|image)\//),
    content_base64: z.string().min(1).max(28_000_000),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("assistant_artifacts").insert({
      user_id: context.userId, title: data.filename.replace(/\.[^.]+$/, ""), filename: data.filename,
      mime_type: data.mime_type, content_base64: data.content_base64, kind: "document", metadata: { source: "gallery", type: "creative" },
    }).select("id,title,filename,mime_type,kind,conversation_id,created_at").single();
    if (error) throw error;
    return row;
  });
