/**
 * NEXORA FINANCE AI — rotinas server-side.
 * Lotes pequenos, tentativas limitadas e isolamento de falhas por usuário.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Db } from "./categorize.server";
import { syncConnection } from "./sync.server";
import { buildOverview, checkBudgets } from "./intelligence.server";
import { brl, loadPrefs } from "./alerts.server";

const db = supabaseAdmin as unknown as Db;
const BATCH = 10;
const MAX_ATTEMPTS = 3;

export async function processSyncEvents(): Promise<{ syncEventsProcessed: number }> {
  const { data: events } = await db
    .from("financial_sync_events")
    .select("*")
    .eq("status", "pending")
    .lt("attempts", MAX_ATTEMPTS)
    .order("created_at")
    .limit(BATCH);

  let processed = 0;
  for (const ev of events ?? []) {
    await db
      .from("financial_sync_events")
      .update({ status: "processing", attempts: (ev.attempts ?? 0) + 1 })
      .eq("id", ev.id);
    try {
      if (ev.user_id && ev.connection_id) {
        if (/revoked|deleted/i.test(ev.event_type)) {
          await db
            .from("financial_connections")
            .update({ status: "revoked", revoked_at: new Date().toISOString() })
            .eq("id", ev.connection_id);
        } else {
          await syncConnection(db, ev.user_id, ev.connection_id, { sinceDays: 30, eventId: `${ev.event_id}:sync` });
        }
      }
      await db
        .from("financial_sync_events")
        .update({ status: "processed", processed_at: new Date().toISOString() })
        .eq("id", ev.id);
      processed++;
    } catch (e) {
      const attempts = (ev.attempts ?? 0) + 1;
      await db
        .from("financial_sync_events")
        .update({
          status: attempts >= MAX_ATTEMPTS ? "failed" : "pending",
          error: (e as Error).message,
        })
        .eq("id", ev.id);
    }
  }
  return { syncEventsProcessed: processed };
}

export async function refreshConnections(): Promise<{ connectionsSynced: number }> {
  const cutoff = new Date(Date.now() - 6 * 3600_000).toISOString();
  const { data: conns } = await db
    .from("financial_connections")
    .select("id, user_id, last_synced_at")
    .in("status", ["synced", "pending", "error"])
    .or(`last_synced_at.is.null,last_synced_at.lt.${cutoff}`)
    .limit(BATCH);

  let synced = 0;
  for (const c of conns ?? []) {
    try {
      const r = await syncConnection(db, c.user_id, c.id, { sinceDays: 30 });
      if (r.status === "synced") synced++;
      await checkBudgets(db, c.user_id);
    } catch (e) {
      console.warn("[finance-ai] conexão não sincronizada:", (e as Error).message);
    }
  }
  return { connectionsSynced: synced };
}

async function sendSummaries(kind: "weekly" | "monthly"): Promise<number> {
  const { data: rows } = await db.from("financial_connections").select("user_id").limit(500);
  const users = [...new Set((rows ?? []).map((r) => r.user_id))];
  const { enqueueEmailEvent, siteUrl } = await import("@/lib/email/engine.server");
  const today = new Date().toISOString().slice(0, 10);
  let sent = 0;

  for (const userId of users) {
    try {
      const prefs = await loadPrefs(db, userId);
      if (kind === "weekly" && !prefs.weekly_summary) continue;
      if (kind === "monthly" && !prefs.monthly_summary) continue;
      if (!prefs.channel_email) continue;

      const overview = await buildOverview(db, userId, kind === "monthly" ? -1 : 0);
      if (overview.txCount === 0) continue;

      await enqueueEmailEvent({
        userId,
        eventType: kind === "weekly" ? "FINANCE_WEEKLY_SUMMARY" : "FINANCE_MONTHLY_SUMMARY",
        referenceId: `finance_${kind}:${today}`,
        scheduledDate: today,
        payload: {
          income: brl(overview.income),
          expense: brl(overview.expense),
          balance: brl(overview.saved),
          tx_count: String(overview.txCount),
          top_category: overview.byCategory[0]?.name ?? "Não categorizado",
          finance_url: `${siteUrl()}/financas`,
        },
      });
      sent++;
    } catch (e) {
      console.warn("[finance-ai] resumo não enfileirado:", (e as Error).message);
    }
  }
  return sent;
}

export async function runFinanceJobs(): Promise<Record<string, number | string>> {
  const now = new Date();
  const out: Record<string, number | string> = {};
  Object.assign(out, await processSyncEvents());
  Object.assign(out, await refreshConnections());

  // Resumo semanal na segunda-feira, mensal no dia 1 (horário do job).
  if (now.getUTCDay() === 1) out["weeklySummaries"] = await sendSummaries("weekly");
  if (now.getUTCDate() === 1) out["monthlySummaries"] = await sendSummaries("monthly");
  return out;
}
