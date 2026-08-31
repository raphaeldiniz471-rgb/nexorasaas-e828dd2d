/**
 * NEXORA — RULE PLANNER.
 * Ordena as regras respeitando dependências e a ordem de camadas
 * (DATABASE → BACKEND → FRONTEND), e aponta lacunas de cobertura.
 */
import type { DomainRule, DomainRulesContract } from "./contract";

export type RulePlan = {
  order: string[]; // ruleIds em ordem de implementação
  byLayer: { DATABASE: string[]; BACKEND: string[]; FRONTEND: string[] };
  criticalFirst: string[];
  cycles: string[][];
  unmappedRequirements: string[];
};

const layersOf = (rule: DomainRule): ("DATABASE" | "BACKEND" | "FRONTEND")[] =>
  rule.enforcement === "DATABASE_AND_BACKEND" ? ["DATABASE", "BACKEND"] : [rule.enforcement];

export function planDomainRules(
  contract: DomainRulesContract,
  allRequirementIds: string[] = [],
): RulePlan {
  const byId = new Map(contract.rules.map((r) => [r.ruleId, r]));
  const deps = new Map(contract.dependencies.map((d) => [d.ruleId, d.dependsOn]));
  const order: string[] = [];
  const state = new Map<string, "visiting" | "done">();
  const cycles: string[][] = [];

  const visit = (id: string, stack: string[]) => {
    const st = state.get(id);
    if (st === "done") return;
    if (st === "visiting") {
      cycles.push([...stack, id]);
      return;
    }
    state.set(id, "visiting");
    for (const dep of deps.get(id) ?? []) if (byId.has(dep)) visit(dep, [...stack, id]);
    state.set(id, "done");
    order.push(id);
  };

  const sorted = [...contract.rules].sort((a, b) => a.priority - b.priority);
  for (const r of sorted) visit(r.ruleId, []);

  const byLayer: RulePlan["byLayer"] = { DATABASE: [], BACKEND: [], FRONTEND: [] };
  for (const id of order) {
    const rule = byId.get(id)!;
    for (const layer of layersOf(rule)) byLayer[layer].push(id);
  }

  const mapped = new Set(contract.rules.flatMap((r) => r.sourceRequirements));
  return {
    order,
    byLayer,
    criticalFirst: order.filter((id) => byId.get(id)!.severity === "CRITICAL"),
    cycles,
    unmappedRequirements: allRequirementIds.filter((r) => !mapped.has(r)),
  };
}
