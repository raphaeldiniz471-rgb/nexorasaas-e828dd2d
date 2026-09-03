/**
 * NEXORA — APPLICATION PROMPT FIDELITY GATE (server-only).
 *
 * Regra absoluta: o aplicativo entregue precisa atender EXATAMENTE o que o
 * usuário escreveu no chat do criador. Este gate audita duas direções:
 *
 *  1. COBERTURA  — todo conceito CITADO explicitamente no prompt existe como
 *     entidade real e tem tela funcional (nada do pedido pode sumir).
 *  2. NEGAÇÃO    — nada que o usuário negou ("sem X", "não quero X") pode
 *     aparecer em entidades, telas, módulos ou navegação.
 *
 * Falha aqui BLOQUEIA a entrega: entregar algo diferente do pedido é defeito.
 */

import { detectConcepts, extractNegations, normalizeText } from "./requirements/requirements-analyzer";
import { CONCEPTS } from "./requirements/concept-lexicon";

export type PromptFidelityReport = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  requested: string[];
  delivered: string[];
  missing: string[];
  negated: string[];
  violations: string[];
};

type ScreenLike = { route?: string; title?: string; entity?: string; kind?: string };

/** Conceitos que o usuário CITOU (explícitos) — o núcleo inegociável do pedido. */
export function explicitConcepts(prompt: string): string[] {
  return detectConcepts(prompt)
    .filter((d) => d.extraction === "explicit")
    .map((d) => d.concept.canonical);
}

/** Termos negados normalizados, expandidos para conceitos canônicos quando possível. */
function negatedConcepts(prompt: string): { terms: string[]; canonicals: string[] } {
  const terms = extractNegations(prompt).map((t) => normalizeText(t)).filter(Boolean);
  const canonicals = CONCEPTS.filter((c) => terms.some((t) => c.terms.test(t))).map((c) => c.canonical);
  return { terms, canonicals };
}

export function auditPromptFidelity(input: {
  prompt: string;
  entities: { name: string }[];
  screens?: ScreenLike[];
  modules?: string[];
}): PromptFidelityReport {
  const prompt = input.prompt ?? "";
  const entityNames = input.entities.map((e) => e.name);
  const delivered = new Set(entityNames);
  const screens = input.screens ?? [];

  const requested = explicitConcepts(prompt);
  const missing = requested.filter((c) => !delivered.has(c));

  const { terms, canonicals } = negatedConcepts(prompt);
  const violations: string[] = [];
  for (const name of entityNames) {
    if (canonicals.includes(name)) violations.push(`entidade "${name}" foi negada no prompt`);
  }
  for (const mod of input.modules ?? []) {
    if (canonicals.includes(mod)) violations.push(`módulo "${mod}" foi negado no prompt`);
  }
  for (const s of screens) {
    const label = normalizeText(`${s.route ?? ""} ${s.title ?? ""}`);
    if (!label.trim()) continue;
    const hit = canonicals.find((c) => label.includes(normalizeText(c).replace(/_/g, " ")) || label.includes(normalizeText(c)));
    if (hit) violations.push(`tela "${s.route ?? s.title}" cobre "${hit}", negado no prompt`);
  }

  // Cobertura de tela: conceito pedido precisa ser operável em alguma tela.
  const screenText = normalizeText(screens.map((s) => `${s.route ?? ""} ${s.entity ?? ""} ${s.title ?? ""}`).join(" "));
  const withoutScreen = requested.filter((c) => delivered.has(c) && !screenText.includes(normalizeText(c)));

  const errors = [
    ...(missing.length ? [`PROMPT_REQUIREMENT_MISSING: pedido no prompt e ausente no aplicativo: ${missing.join(", ")}`] : []),
    ...(violations.length ? [`PROMPT_NEGATION_VIOLATION: ${violations.slice(0, 8).join(" | ")}`] : []),
  ];
  const warnings = withoutScreen.length
    ? [`PROMPT_CONCEPT_WITHOUT_SCREEN: ${withoutScreen.join(", ")}`]
    : [];

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    requested,
    delivered: entityNames,
    missing,
    negated: terms,
    violations,
  };
}
