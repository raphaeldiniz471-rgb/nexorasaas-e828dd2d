/**
 * NEXORA — AI GOVERNANCE DASHBOARD (FASE 4.5)
 *
 * Consolida: catálogo de cérebros, custos por modelo, decisões recentes
 * e distribuição de complexidade. Read-only.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getCostSummary, type CostSummary } from "./cost-intelligence.server";
import { listBrains, type BrainRegistryRow } from "./brain-registry.server";

export interface DecisionRow {
  id: string;
  flow: string;
  decision: string;
  reason: string | null;
  model_selected: string | null;
  profile_selected: string | null;
  complexity: string | null;
  created_at: string;
}

export interface GovernanceDashboard {
  brains: BrainRegistryRow[];
  costs: CostSummary[];
  totalCost: number;
  recentDecisions: DecisionRow[];
  complexityDistribution: Record<string, number>;
}

export async function getGovernanceDashboard(): Promise<GovernanceDashboard> {
  const [brains, costs, decRes] = await Promise.all([
    listBrains({ activeOnly: false }),
    getCostSummary({ sinceDays: 30 }),
    supabaseAdmin
      .from("nexora_ai_decisions" as never)
      .select("id, flow, decision, reason, model_selected, profile_selected, complexity, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const decisions = (decRes.data ?? []) as unknown as DecisionRow[];
  const dist: Record<string, number> = { low: 0, medium: 0, high: 0, critical: 0 };
  for (const d of decisions) {
    const k = (d.complexity ?? "").toLowerCase();
    if (k in dist) dist[k]++;
  }

  const totalCost = Number(costs.reduce((s, c) => s + c.cost, 0).toFixed(4));

  return {
    brains,
    costs,
    totalCost,
    recentDecisions: decisions.slice(0, 50),
    complexityDistribution: dist,
  };
}

export const AIGovernanceDashboard = { getGovernanceDashboard };
