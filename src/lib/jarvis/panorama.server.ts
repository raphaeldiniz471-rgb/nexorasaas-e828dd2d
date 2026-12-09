// Leitura do panorama do dono — SERVER ONLY. Quem chama já provou o papel de dono (ou é a rotina agendada).
import { mapWithConcurrency } from "@/lib/async-pool";
import { brtDay, dailyEmailWindow, panoramaEmail, usageBreakdown, type Panorama } from "./panorama";

const CAP = 1000; // teto de linhas por leitura; acima disso o panorama avisa que é parcial

export async function readPanorama(since: string, until: string): Promise<Panorama> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const win = (q: any, col = "created_at") => q.gte(col, since).lt(col, until);
  const count = (table: string, col = "created_at", apply: (q: any) => any = (q) => q) => async () => {
    const { count: c, error } = await apply(win(db.from(table).select("*", { count: "exact", head: true }), col));
    if (error) throw new Error(`Leitura de ${table} indisponível.`);
    return (c ?? 0) as number;
  };
  const rows = (table: string, cols: string, apply: (q: any) => any = (q) => q) => async () => {
    const { data, error } = await apply(win(db.from(table).select(cols))).limit(CAP);
    if (error) throw new Error(`Leitura de ${table} indisponível.`);
    return (data ?? []) as any[];
  };
  const tasks: (() => Promise<any>)[] = [
    count("nexora_site_visits", "last_seen_at"),
    count("nexora_site_visits", "first_seen_at"),
    count("profiles"),
    count("ai_builder_projects", "created_at", (q) => q.not("published_at", "is", null)),
    count("ai_gateway_calls"),
    count("ai_gateway_calls", "created_at", (q) => q.eq("status", "error")),
    rows("assistant_turn_logs", "user_id,intent"),
    rows("credit_operations", "user_id,operation_code,consumed_amount", (q) => q.eq("state", "CONSUMED")),
    rows("ai_builder_projects", "user_id"),
  ];
  const r = await mapWithConcurrency(tasks, 6, (t) => t());
  const turns = r[6] as any[], ops = r[7] as any[], projects = r[8] as any[];
  const users = new Set<string>();
  for (const x of [...turns, ...ops, ...projects]) if (x.user_id) users.add(x.user_id);
  return {
    since, until,
    visitors: r[0], newVisitors: r[1], signups: r[2],
    activeUsers: users.size, assistantTurns: turns.length, projects: projects.length, published: r[3],
    aiCalls: r[4], aiFailures: r[5],
    creditsUsed: ops.reduce((s, o) => s + (Number(o.consumed_amount) || 0), 0),
    creditUsers: new Set(ops.map((o) => o.user_id).filter(Boolean)).size,
    usage: usageBreakdown([...turns.map((t) => String(t.intent ?? "outros")), ...ops.map((o) => String(o.operation_code ?? "outros"))]),
    partial: turns.length >= CAP || ops.length >= CAP || projects.length >= CAP,
  };
}

// E-mail diário das 9h (Brasília) para cada dono; um registro por dono/dia impede envio repetido.
export async function sendDailyOwnerPanorama(now = new Date()): Promise<{ sent: number; skipped: string | null }> {
  const w = dailyEmailWindow(now);
  if (!w) return { sent: 0, skipped: "fora do horário" };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const { data: owners } = await db.from("user_roles").select("user_id").eq("role", "owner");
  const ids = [...new Set<string>((owners ?? []).map((o: any) => o.user_id))];
  if (!ids.length) return { sent: 0, skipped: "sem dono" };
  const { data: done } = await db.from("jarvis_audit").select("owner_id").eq("integration_id", "panorama").eq("action", "daily_email").gte("created_at", w.since).in("owner_id", ids);
  const sentTo = new Set<string>((done ?? []).map((d: any) => d.owner_id));
  const pending = ids.filter((id) => !sentTo.has(id));
  if (!pending.length) return { sent: 0, skipped: "já enviado hoje" };
  const p = await readPanorama(w.since, w.until);
  const mail = panoramaEmail(p, brtDay(now));
  const { renderOwnerEmail } = await import("@/lib/email/templates");
  const { sendWithResend } = await import("@/lib/email/resend.server");
  const html = renderOwnerEmail(mail.subject, mail.content);
  let sent = 0;
  for (const id of pending) {
    const { data: u } = await supabaseAdmin.auth.admin.getUserById(id);
    const to = u?.user?.email;
    if (!to) continue;
    // Registra antes de enviar: uma falha de envio não gera e-mails repetidos na hora seguinte.
    const { data: mark, error } = await db.from("jarvis_audit").insert({ owner_id: id, integration_id: "panorama", action: "daily_email", outcome: "enviando" }).select("id").single();
    if (error) continue;
    const res = await sendWithResend({ to, subject: mail.subject, html, label: "owner_panorama" });
    await db.from("jarvis_audit").update({ outcome: res.ok ? "enviado" : `falhou: ${res.error}`.slice(0, 200) }).eq("id", mark.id);
    if (res.ok) sent++;
  }
  return { sent, skipped: null };
}
