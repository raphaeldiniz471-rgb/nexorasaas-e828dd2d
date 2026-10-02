import { idempotencyKey, nextSocialRun, PLATFORM_MODE, type Platform } from "./social";

type Row = any;

/** Publica um criativo no TikTok pela integração oficial. */
async function publishTikTok(creative: { title: string; mime_type: string; content_base64: string }, text: string) {
  const lov = process.env["LOVABLE_API_KEY"];
  const key = process.env["TIKTOK_API_KEY"];
  if (!lov || !key) return { status: "failed" as const, error: "Integração do TikTok ainda não conectada." };
  if (!creative.mime_type.startsWith("video/")) return { status: "failed" as const, error: "O TikTok aceita apenas vídeos." };
  const bytes = Buffer.from(creative.content_base64, "base64");
  const headers = { Authorization: `Bearer ${lov}`, "X-Connection-Api-Key": key, "Content-Type": "application/json" };
  const init = await fetch("https://connector-gateway.lovable.dev/tiktok/post/publish/video/init/", {
    method: "POST", headers,
    body: JSON.stringify({
      post_info: { title: text.slice(0, 2200), privacy_level: "SELF_ONLY" },
      source_info: { source: "FILE_UPLOAD", video_size: bytes.length, chunk_size: bytes.length, total_chunk_count: 1 },
    }),
  });
  if (!init.ok) return { status: "failed" as const, error: `TikTok recusou [${init.status}]: ${(await init.text()).slice(0, 200)}` };
  const j: any = await init.json();
  const url = j?.data?.upload_url;
  if (!url) return { status: "failed" as const, error: "TikTok não retornou endereço de envio." };
  const up = await fetch(url, { method: "PUT", headers: { "Content-Type": creative.mime_type, "Content-Range": `bytes 0-${bytes.length - 1}/${bytes.length}` }, body: bytes });
  if (!up.ok) return { status: "failed" as const, error: `Envio ao TikTok falhou [${up.status}]` };
  return { status: "published" as const, error: null };
}

function textFor(a: Row, platform: Platform) {
  const c = a.same_config ? a.config?.shared ?? {} : a.config?.[platform] ?? {};
  return [c.title, c.description ?? c.caption, c.hashtags].filter(Boolean).join("\n\n");
}

/** Executa uma automação para um horário. Idempotente por conta/horário. */
export async function runSocialAutomation(admin: any, a: Row, scheduledFor: string) {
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
    else if (PLATFORM_MODE[platform].auto && acc.status === "connected") r = await publishTikTok(creative, textFor(a, platform)).catch((e) => ({ status: "failed" as const, error: String(e?.message ?? e) }));
    else if (PLATFORM_MODE[platform].auto) r = { status: "failed", error: "Conta ainda não autorizada no TikTok." };
    else r = { status: "pending_manual", error: null };
    const { error } = await admin.from("social_publish_runs").insert({
      user_id: a.user_id, automation_id: a.id, account_id: acc.id, platform, handle: acc.handle,
      creative_id: creative?.id ?? null, scheduled_for: scheduledFor, status: r.status, error: r.error, idempotency_key: key,
    });
    if (!error) results.push({ platform, ...r });
  }
  const next = nextSocialRun({ frequency: a.frequency, weekdays: a.weekdays, times: a.times, run_at: a.run_at, timezone: a.timezone });
  await admin.from("social_automations").update({ cursor: (a.cursor ?? 0) + 1, last_run_at: new Date().toISOString(), next_run_at: next }).eq("id", a.id);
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
