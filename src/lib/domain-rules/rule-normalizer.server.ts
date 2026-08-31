/**
 * NEXORA — RULE NORMALIZER.
 * Canonicaliza nomes, remove duplicidade semântica, ordena por prioridade e
 * eleva a camada de enforcement quando a regra é crítica.
 */
import type { DomainRule, DomainRulesContract } from "./contract";

const canonicalName = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/** Regras críticas nunca podem depender exclusivamente do frontend. */
function hardenEnforcement(rule: DomainRule): DomainRule {
  if ((rule.severity === "CRITICAL" || rule.severity === "HIGH") && rule.enforcement === "FRONTEND") {
    return { ...rule, enforcement: "DATABASE_AND_BACKEND" };
  }
  return rule;
}

export function normalizeDomainRules(contract: DomainRulesContract): DomainRulesContract {
  const seen = new Map<string, DomainRule>();

  for (const raw of contract.rules) {
    const rule = hardenEnforcement({ ...raw, name: canonicalName(raw.name) });
    const key = `${rule.category}:${rule.name}`;
    const prev = seen.get(key);
    if (!prev) {
      seen.set(key, rule);
      continue;
    }
    // Mescla: mantém a mais severa e une rastreabilidade.
    const keep = prev.priority <= rule.priority ? prev : rule;
    const other = keep === prev ? rule : prev;
    seen.set(key, {
      ...keep,
      origin: keep.origin === "EXPLICIT" || other.origin === "EXPLICIT" ? "EXPLICIT" : "INFERRED",
      sourceRequirements: Array.from(new Set([...keep.sourceRequirements, ...other.sourceRequirements])).filter(Boolean),
      entities: Array.from(new Set([...keep.entities, ...other.entities])),
      fields: Array.from(new Set([...keep.fields, ...other.fields])),
      actors: Array.from(new Set([...keep.actors, ...other.actors])),
      conditions: Array.from(new Set([...keep.conditions, ...other.conditions])),
      invariants: Array.from(new Set([...keep.invariants, ...other.invariants])),
    });
  }

  const rules = Array.from(seen.values()).sort(
    (a, b) => a.priority - b.priority || a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
  );
  const kept = new Set(rules.map((r) => r.ruleId));

  return {
    ...contract,
    rules,
    dependencies: contract.dependencies
      .filter((d) => kept.has(d.ruleId))
      .map((d) => ({ ruleId: d.ruleId, dependsOn: d.dependsOn.filter((x) => kept.has(x)) }))
      .filter((d) => d.dependsOn.length > 0),
  };
}
