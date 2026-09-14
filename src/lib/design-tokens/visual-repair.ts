/**
 * NEXORA V6 — VISUAL SOVEREIGNTY REPAIR.
 *
 * O Fidelity Gate deixou de ser observacional: quando o HTML final contraria
 * os ProjectDesignTokens ou uma restrição explícita do usuário, este módulo
 * aplica um reparo DETERMINÍSTICO (derivado dos tokens do próprio projeto,
 * nunca de um template universal) e o gate reavalia o resultado.
 *
 * Regra: o reparo só corrige violações reais. Ele não inventa estética.
 */
import type { ProjectDesignTokens } from "./types";
import type { TokenViolation } from "./design-token-fidelity-gate";
import type { VisualConstraints } from "../visual-intent/visual-constraints";

const STYLE_ID = "nexora-visual-sovereignty";

export type RepairResult = { html: string; applied: string[] };

/** Constrói regras corretivas para as violações detectadas. */
export function buildRepairCss(
  violations: TokenViolation[],
  t: ProjectDesignTokens,
  constraints?: VisualConstraints,
): { css: string; applied: string[] } {
  const codes = new Set(violations.map((v) => v.code));
  const rules: string[] = [];
  const applied: string[] = [];
  const add = (code: string, css: string) => {
    rules.push(css);
    applied.push(code);
  };
  // FIDELIDADE: o reparo nunca sobrescreve uma escolha explícita do cliente.
  const explicit = (constraints ?? {}) as Record<string, unknown>;
  const userWants = (key: string) => explicit[key] === true || explicit[key] === "required";
  const guard = (key: string, code: string, css: string) => {
    if (userWants(key)) return;
    add(code, css);
  };

  if (codes.has("CONSTRAINT_SHADOW") || codes.has("CONSTRAINT_SHADOW_CSS"))
    guard("shadow", "CONSTRAINT_SHADOW", `html body *{box-shadow:none}`);
  if (codes.has("CONSTRAINT_SHADOW_REQUIRED"))
    add("CONSTRAINT_SHADOW_REQUIRED", `html body .nx-card,html body [class*="card"]{box-shadow:${t.shape.shadow}}`);
  if (codes.has("CONSTRAINT_ROUNDED_FORBIDDEN") || codes.has("CONSTRAINT_ROUNDED_FORBIDDEN_CSS") || codes.has("CONSTRAINT_PILL"))
    guard("rounded", "CONSTRAINT_ROUNDED", `html body *{border-radius:${t.shape.radius}}`);
  if (codes.has("CONSTRAINT_SERIF_FORBIDDEN") || codes.has("CONSTRAINT_SERIF_FORBIDDEN_CSS"))
    guard(
      "serif",
      "CONSTRAINT_SERIF",
      `html body{font-family:${t.typography.bodyFamily},system-ui,sans-serif}html body h1,html body h2,html body h3{font-family:${t.typography.displayFamily},system-ui,sans-serif}`,
    );
  if (codes.has("CONSTRAINT_SERIF_REQUIRED"))
    add("CONSTRAINT_SERIF_REQUIRED", `html body h1,html body h2,html body h3{font-family:${t.typography.displayFamily},Georgia,serif}`);
  if (codes.has("CONSTRAINT_GRADIENT_CSS"))
    guard("gradient", "CONSTRAINT_GRADIENT", `html body *{background-image:none}`);
  if (codes.has("CONSTRAINT_MOTION_FORBIDDEN") || codes.has("MOTION_MISMATCH"))
    guard("animation", "CONSTRAINT_MOTION", `html body *{animation:none;transition:none}`);
  if (codes.has("CONSTRAINT_FULL_BLEED"))
    add("CONSTRAINT_FULL_BLEED", `html body section,html body header,html body footer{width:100%;max-width:100%;padding-left:0;padding-right:0}`);
  if (codes.has("CONSTRAINT_CENTERED") || codes.has("CONSTRAINT_CENTERED_HERO"))
    add("CONSTRAINT_CENTERED", `html body section,html body header{text-align:${t.composition.alignment}}`);
  if (codes.has("CONSTRAINT_DENSITY"))
    add("CONSTRAINT_DENSITY", `html body section{padding-top:${t.layout.sectionPadding};padding-bottom:${t.layout.sectionPadding}}`);
  if (codes.has("CONTAINER_MISMATCH"))
    add("CONTAINER_MISMATCH", `html body .nx-wrap,html body .wrap{width:${t.layout.containerWidth};margin-inline:auto}`);

  return { css: rules.join(""), applied };
}

/** Aplica o reparo no HTML final (último bloco de estilo, sem !important artístico). */
export function repairVisualViolations(
  html: string,
  violations: TokenViolation[],
  tokens: ProjectDesignTokens,
  constraints?: VisualConstraints,
): RepairResult {
  const { css, applied } = buildRepairCss(violations, tokens, constraints);
  if (!css) return { html, applied: [] };
  const clean = html.replace(new RegExp(`<style id="${STYLE_ID}">[\\s\\S]*?</style>`, "i"), "");
  const tag = `<style id="${STYLE_ID}">${css}</style>`;
  if (/<\/body>/i.test(clean)) return { html: clean.replace(/<\/body>/i, `${tag}</body>`), applied };
  if (/<\/head>/i.test(clean)) return { html: clean.replace(/<\/head>/i, `${tag}</head>`), applied };
  return { html: clean + tag, applied };
}
