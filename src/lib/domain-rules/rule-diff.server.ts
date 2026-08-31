/**
 * NEXORA — RULE DIFF.
 * Compara versões do DomainRulesContract e invalida evidência antiga quando a
 * regra muda. Evidência nunca é reaproveitada para outra implementação.
 */
import type { DomainRule, DomainRulesContract, RuleVerificationEvidence } from "./contract";

export type RuleChange = {
  ruleId: string;
  name: string;
  change: "ADDED" | "REMOVED" | "CHANGED";
  fields: string[];
  severity: DomainRule["severity"];
  invalidatesVerification: boolean;
};

export type RuleDiffReport = {
  added: RuleChange[];
  removed: RuleChange[];
  changed: RuleChange[];
  invalidatedRuleIds: string[];
  impact: { database: boolean; backend: boolean; frontend: boolean; tests: boolean; rls: boolean };
};

const SIGNIFICANT: (keyof DomainRule)[] = [
  "description",
  "category",
  "severity",
  "enforcement",
  "conditions",
  "action",
  "entities",
  "fields",
  "actors",
  "invariants",
];

const val = (r: DomainRule, k: keyof DomainRule) => JSON.stringify(r[k] ?? null);

export function diffDomainRules(before: DomainRulesContract, after: DomainRulesContract): RuleDiffReport {
  const byName = (c: DomainRulesContract) => new Map(c.rules.map((r) => [r.name, r]));
  const a = byName(before);
  const b = byName(after);

  const added: RuleChange[] = [];
  const removed: RuleChange[] = [];
  const changed: RuleChange[] = [];

  for (const [name, rule] of b) {
    const prev = a.get(name);
    if (!prev) {
      added.push({ ruleId: rule.ruleId, name, change: "ADDED", fields: [], severity: rule.severity, invalidatesVerification: true });
      continue;
    }
    const fields = SIGNIFICANT.filter((k) => val(prev, k) !== val(rule, k)).map(String);
    if (fields.length)
      changed.push({ ruleId: rule.ruleId, name, change: "CHANGED", fields, severity: rule.severity, invalidatesVerification: true });
  }
  for (const [name, rule] of a) {
    if (!b.has(name))
      removed.push({ ruleId: rule.ruleId, name, change: "REMOVED", fields: [], severity: rule.severity, invalidatesVerification: true });
  }

  const touched = [...added, ...changed];
  const afterById = new Map(after.rules.map((r) => [r.ruleId, r]));
  const impact = {
    database: touched.some((c) => {
      const r = afterById.get(c.ruleId);
      return !r || r.enforcement === "DATABASE" || r.enforcement === "DATABASE_AND_BACKEND";
    }),
    backend: touched.some((c) => {
      const r = afterById.get(c.ruleId);
      return !r || r.enforcement !== "FRONTEND";
    }),
    frontend: touched.some((c) => ["VALIDATION", "STATE_TRANSITION", "AUTHORIZATION"].includes(afterById.get(c.ruleId)?.category ?? "")),
    tests: touched.length > 0 || removed.length > 0,
    rls: touched.some((c) => afterById.get(c.ruleId)?.category === "AUTHORIZATION"),
  };

  return {
    added,
    removed,
    changed,
    invalidatedRuleIds: touched.map((c) => c.ruleId),
    impact,
  };
}

/** Remove evidência de regras alteradas — nova execução é obrigatória. */
export function invalidateEvidence(
  evidence: RuleVerificationEvidence[],
  diff: RuleDiffReport,
): RuleVerificationEvidence[] {
  const invalid = new Set(diff.invalidatedRuleIds);
  return evidence.filter((e) => !invalid.has(e.ruleId));
}
