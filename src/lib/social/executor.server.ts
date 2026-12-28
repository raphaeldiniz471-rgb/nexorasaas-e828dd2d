import { idempotencyKey, nextSocialRun, PLATFORM_MODE, type Platform } from "./social";
import { publishInstagramWithToken, publishTikTokWithToken, validAccessToken } from "./oauth.server";

type Row = any;

function textFor(a: Row, platform: Platform) {
  const c = a.same_config ? a.config?.shared ?? {} : a.config?.[platform] ?? {};
  return [c.title, c.description ?? c.caption, c.hashtags].filter(Boolean).join("\n\n");
}

/** Publica com o token OAuth do próprio usuário (TikTok/Instagram). */
async function publishWithAccount(admin: any, acc: Row, creative: Row, text: string) {
  const token = await validAccessToken(admin, acc);
  if (!token) return { status: "failed" as const, error: "Autorização expirada — reconecte a conta nas Automações." };
  if (acc.platform === "tiktok") return publishTikTokWithToken(token, creative, text);
  if (acc.platform === "instagram") return publishInstagramWithToken(admin, acc, token, creative, text);
  return { status: "pending_manual" as const, error: null };
}

/** Executa uma automação para um horário. Idempotente por conta/horário. */
export async function runSocialAutomation(admin: any, a: Row, scheduledFor: string) {
  await admin.from("social_automation_events").insert({
    user_id: a.user_id, automation_id: a.id, event_type: "execution_started", summary: "Execução iniciada", details: { scheduled_for: scheduledFor },
  });
  const { data: accounts } = await admin.from("social_accounts").select("*").in("id", a.account_ids?.length ? a.account_ids : ["00000000-0000-0000-0000-000000000000"]).eq("user_id", a.user_id);
  const creatives: string[] = a.creative_ids ?? [];
  const creativeId = creatives.length ? creatives[(a.cursor ?? 0) % creatives.length] : null;
  const { data: creative } = creativeId
    ? await admin.from("assistant_artifacts").select("id,title,mime_type,content_base64").eq("id", creativeId).eq("user_id", a.user_id).maybeSingle()
    : { data: null };
  const results: any[] = [];
  for (const acc of accounts ?? []) {
    const key = idempotencyKey(a.id, scheduledFor, acc.id);
    const { data: exists } = await admin.from("social_publish_runs").select("id").eq("idempotency_key", key).maybeSingle();
    if (exists) continue;
    const platform = acc.platform as Platform;
    let r: { status: "published" | "failed" | "pending_manual"; error: string | null };
    if (!creative) r = { status: "failed", error: "Nenhum criativo disponível." };
    else if (PLATFORM_MODE[platform].auto && acc.status === "connected") r = await publishWithAccount(admin, acc, creative, textFor(a, platform)).catch((e) => ({ status: "failed" as const, error: String(e?.message ?? e).slice(0, 200) }));
    else if (PLATFORM_MODE[platform].auto) r = { status: "failed", error: `Conta ainda não conectada no ${platform === "tiktok" ? "TikTok" : "Instagram"}.` };
    else r = { status: "pending_manual", error: null };
    const { error } = await admin.from("social_publish_runs").insert({
      user_id: a.user_id, automation_id: a.id, account_id: acc.id, platform, handle: acc.handle,
      creative_id: creative?.id ?? null, scheduled_for: scheduledFor, status: r.status, error: r.error, idempotency_key: key,
    });
    if (!error) results.push({ platform, ...r });
  }
  const next = nextSocialRun({ frequency: a.frequency, weekdays: a.weekdays, times: a.times, run_at: a.run_at, timezone: a.timezone });
  await admin.from("social_automations").update({ cursor: (a.cursor ?? 0) + 1, last_run_at: new Date().toISOString(), next_run_at: next }).eq("id", a.id);
  const failed = results.filter((result) => result.status === "failed");
  await admin.from("social_automation_events").insert({
    user_id: a.user_id,
    automation_id: a.id,
    event_type: failed.length ? "execution_failed" : "execution_completed",
    summary: failed.length ? `Execução concluída com ${failed.length} falha(s)` : "Execução concluída",
    details: { scheduled_for: scheduledFor, results },
  });
  return results;
}

export async function processDueSocialAutomations(limit = 20) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: due } = await supabaseAdmin.from("social_automations").select("*")
    .eq("status", "active").not("next_run_at", "is", null).lte("next_run_at", new Date().toISOString()).limit(limit);
  let ran = 0;
  for (const a of due ?? []) { await runSocialAutomation(supabaseAdmin, a, a.next_run_at!); ran++; }
  return { social: ran };
}
