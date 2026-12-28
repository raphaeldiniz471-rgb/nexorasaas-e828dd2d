/**
 * Pipeline Monitor & Learning Engine — registra métricas de cada execução
 * do pipeline (tempos, status, motivo de bloqueio, reparos) e agrega
 * indicadores para o painel do owner.
 */

export const PIPELINE_VERSION = "1.0.0";
export const LIBRARY_VERSION = "1.0.0";
export const UI_VERSION = "1.0.0";

export type StageTimings = Record<string, number>;

export type ExecutionRecord = {
  userId?: string | null;
  prompt?: string;
  category?: string | null;
  niche?: string | null;
  intent?: string | null;
  status: "APPROVED" | "AUTO_REPAIR" | "BLOCK_DELIVERY";
  firstPassStatus?: string | null;
  errorCode?: string | null;
  repaired: boolean;
  repairStages: string[];
  durationMs: number;
  stageTimings: StageTimings;
  reasons: unknown[];
};

/** Grava uma execução. Nunca lança — monitoramento não pode quebrar o pipeline. */
export async function recordExecution(rec: ExecutionRecord): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (supabaseAdmin as unknown as { from: (t: string) => { insert: (v: unknown) => Promise<{ error: unknown }> } })
      .from("nexora_pipeline_executions")
      .insert({
        user_id: rec.userId ?? null,
        prompt: (rec.prompt ?? "").slice(0, 2000),
        category: rec.category ?? null,
        niche: rec.niche ?? null,
        intent: rec.intent ?? null,
        status: rec.status,
        first_pass_status: rec.firstPassStatus ?? null,
        error_code: rec.errorCode ?? null,
        repaired: rec.repaired,
        repair_stages: rec.repairStages,
        duration_ms: rec.durationMs,
        stage_timings: rec.stageTimings,
        reasons: rec.reasons,
        pipeline_version: PIPELINE_VERSION,
        library_version: LIBRARY_VERSION,
        ui_version: UI_VERSION,
      });
  } catch (err) {
    console.warn("[pipeline-monitor] falha ao registrar execução:", (err as Error).message);
  }
}

/** Utilitário para medir o tempo de um estágio síncrono. */
export function timeStage<T>(timings: StageTimings, name: string, fn: () => T): T {
  const t0 = Date.now();
  try { return fn(); } finally { timings[name] = Date.now() - t0; }
}

export type PipelineDashboard = {
  total: number;
  approved: number;
  blocked: number;
  autoRepair: number;
  firstPassApprovalRate: number;
  repairSuccessRate: number;
  avgDurationMs: number;
  byNiche: Array<{ niche: string; total: number; approved: number; blocked: number }>;
  topErrors: Array<{ code: string; count: number }>;
  recent: Array<{
    id: string; created_at: string; niche: string | null; status: string;
    error_code: string | null; duration_ms: number; repaired: boolean;
  }>;
};

/** Agrega indicadores para o painel do owner. */
export async function loadPipelineDashboard(limit = 200): Promise<PipelineDashboard> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await (supabaseAdmin as unknown as {
    from: (t: string) => {
      select: (c: string) => {
        order: (c: string, o: { ascending: boolean }) => {
          limit: (n: number) => Promise<{ data: Array<Record<string, unknown>> | null }>;
        };
      };
    };
  })
    .from("nexora_pipeline_executions")
    .select("id,created_at,niche,status,error_code,duration_ms,repaired,first_pass_status")
    .order("created_at", { ascending: false })
    .limit(limit);
  const rows = (data ?? []) as Array<{
    id: string; created_at: string; niche: string | null; status: string;
    error_code: string | null; duration_ms: number; repaired: boolean;
    first_pass_status: string | null;
  }>;
  const total = rows.length;
  const approved = rows.filter((r) => r.status === "APPROVED").length;
  const blocked = rows.filter((r) => r.status === "BLOCK_DELIVERY").length;
  const firstApproved = rows.filter((r) => r.first_pass_status === "APPROVED").length;
  const repaired = rows.filter((r) => r.repaired);
  const repairApproved = repaired.filter((r) => r.status === "APPROVED").length;
  const durSum = rows.reduce((a, r) => a + (r.duration_ms || 0), 0);

  const nicheMap = new Map<string, { total: number; approved: number; blocked: number }>();
  for (const r of rows) {
    const k = r.niche ?? "—";
    const e = nicheMap.get(k) ?? { total: 0, approved: 0, blocked: 0 };
    e.total++;
    if (r.status === "APPROVED") e.approved++;
    if (r.status === "BLOCK_DELIVERY") e.blocked++;
    nicheMap.set(k, e);
  }
  const errMap = new Map<string, number>();
  for (const r of rows) if (r.error_code) errMap.set(r.error_code, (errMap.get(r.error_code) ?? 0) + 1);

  return {
    total, approved, blocked, autoRepair: repaired.length,
    firstPassApprovalRate: total ? firstApproved / total : 0,
    repairSuccessRate: repaired.length ? repairApproved / repaired.length : 0,
    avgDurationMs: total ? Math.round(durSum / total) : 0,
    byNiche: [...nicheMap.entries()].map(([niche, v]) => ({ niche, ...v }))
      .sort((a, b) => b.total - a.total).slice(0, 12),
    topErrors: [...errMap.entries()].map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count).slice(0, 12),
    recent: rows.slice(0, 30),
  };
}
