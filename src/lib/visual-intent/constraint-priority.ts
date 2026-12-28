/**
 * NEXORA — CONSTRAINT PRIORITY SYSTEM.
 *
 * Ordem ABSOLUTA:
 * 1. Instrução explícita do usuário
 * 2. Coerência com o objetivo do projeto
 * 3. Inteligência criativa da Nexora
 * 4. Boas práticas de UX/UI
 * 5. Defaults internos
 *
 * A IA NUNCA sobrescreve pedido explícito. Quando o pedido é genérico,
 * a inteligência decide (DEFAULT INTELLIGENCE), nunca template fixo.
 */
import type { PromptInterpretation, UserConstraint } from "./types";

export type Layer = "user_explicit" | "project_goal" | "nexora_intelligence" | "ux_best_practice" | "default";

const RANK: Record<Layer, number> = {
  user_explicit: 1,
  project_goal: 2,
  nexora_intelligence: 3,
  ux_best_practice: 4,
  default: 5,
};

export type Resolution<T> = { value: T; layer: Layer; why: string; quote?: string };

/** Resolve um valor respeitando a hierarquia (menor rank vence). */
export function resolve<T>(candidates: Array<Resolution<T> | null | undefined>): Resolution<T> {
  const list = candidates.filter(Boolean) as Resolution<T>[];
  if (!list.length) throw new Error("CONSTRAINT_PRIORITY: nenhum candidato");
  return list.reduce((best, cur) => (RANK[cur.layer] < RANK[best.layer] ? cur : best));
}

export function findConstraint(
  interpretation: PromptInterpretation,
  kind: UserConstraint["kind"],
  target: string,
): UserConstraint | undefined {
  return interpretation.constraints.find((c) => c.kind === kind && c.target === target);
}

/** true quando o prompt é genérico: a Nexora decide com liberdade total. */
export function isUnderdetermined(interpretation: PromptInterpretation): boolean {
  return interpretation.specificity < 0.35;
}

/** Auditoria: nenhuma decisão pode contrariar constraint explícito do usuário. */
export function auditConstraintViolations(
  interpretation: PromptInterpretation,
  applied: Record<string, unknown>,
): string[] {
  const violations: string[] = [];
  const forbidden = interpretation.constraints.filter((c) => c.kind === "forbid");
  for (const c of forbidden) {
    if (c.target === "cards" && applied.cards === true) violations.push("cards proibidos pelo usuário");
    if (c.target === "animation" && applied.motion && applied.motion !== "none")
      violations.push("animação proibida pelo usuário");
    if (c.target === "dark" && applied.mode === "dark") violations.push("fundo escuro recusado pelo usuário");
    if (c.target === "images" && applied.images === true) violations.push("imagens recusadas pelo usuário");
    if (c.target === "gradient" && applied.accent === "gradient") violations.push("gradiente recusado pelo usuário");
    if (c.target === "pricing" && applied.pricing === true) violations.push("preços recusados pelo usuário");
  }
  const required = interpretation.constraints.filter((c) => c.kind === "require");
  for (const c of required) {
    if (c.target === "dark" && applied.mode !== "dark") violations.push("fundo escuro exigido não aplicado");
    if (c.target === "light" && applied.mode === "dark") violations.push("fundo claro exigido não aplicado");
  }
  return violations;
}
