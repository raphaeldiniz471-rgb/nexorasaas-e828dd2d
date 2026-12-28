/**
 * NEXORA V8 — VISUAL COMPLIANCE LAYER (server-only).
 *
 * Verificação objetiva de que a cadeia canônica não foi contornada:
 *
 *   plan ↔ tokens ↔ constraints ↔ blueprint ↔ CSS ↔ DOM
 *
 * Esta camada NÃO decide design. Ela apenas detecta:
 *   identity-drift · constraint-violation · renderer-bypass
 *   legacy-visual-authority · hardcoded-visual-value · token-mismatch
 */
import { auditDesignTokenFidelity, type ProjectDesignTokens } from "./design-tokens";
import type { VisualConstraints } from "./visual-intent/visual-constraints";

export type ComplianceCategory =
  | "identity-drift"
  | "constraint-violation"
  | "renderer-bypass"
  | "legacy-visual-authority"
  | "hardcoded-visual-value"
  | "token-mismatch"
  | "blueprint-drift";

export type ComplianceFinding = {
  category: ComplianceCategory;
  code: string;
  message: string;
  severity: "error" | "warning";
  evidence?: string;
};

export type ComplianceReport = {
  ok: boolean;
  score: number;
  findings: ComplianceFinding[];
  checked: string[];
  /** autoridades visuais legítimas encontradas no artefato */
  authorities: string[];
  /** qualquer autoridade visual não canônica (meta absoluta: 0) */
  unauthorizedAuthorities: string[];
};

/** Campos que TODO projeto moderno precisa carregar. */
export const CANONICAL_CONTEXT_FIELDS = [
  "planId",
  "planVersion",
  "visualFingerprint",
  "tokenFingerprint",
  "tokens",
  "constraints",
  "blueprint",
  "architectureFingerprint",
] as const;

export type CanonicalVisualContext = Partial<Record<(typeof CANONICAL_CONTEXT_FIELDS)[number], unknown>>;

export class CanonicalContextMissingError extends Error {
  readonly code = "CANONICAL_CONTEXT_MISSING";
  readonly missing: string[];
  constructor(missing: string[]) {
    super(`CANONICAL_CONTEXT_MISSING: ${missing.join(", ")}`);
    this.name = "CanonicalContextMissingError";
    this.missing = missing;
  }
}

/**
 * Projeto moderno sem contexto canônico é ERRO CONTROLADO — nunca motivo para
 * inventar fonte, paleta, layout ou radius default.
 */
export function assertCanonicalContext(ctx: CanonicalVisualContext): { ok: boolean; missing: string[] } {
  const missing = CANONICAL_CONTEXT_FIELDS.filter((f) => {
    const v = ctx[f];
    return v === undefined || v === null || v === "";
  });
  return { ok: missing.length === 0, missing: [...missing] };
}

export function requireCanonicalContext(ctx: CanonicalVisualContext): void {
  const r = assertCanonicalContext(ctx);
  if (!r.ok) throw new CanonicalContextMissingError(r.missing);
}

/* ─────────────────────────── detectores ─────────────────────────── */

const HARDCODED_FONTS = /font-family\s*:\s*(?!var\(|inherit|initial)([^;"}]+)/gi;
const NUMERIC_RADIUS = /border-radius\s*:\s*(?!var\()(\d+)(px|rem)/gi;
const NUMERIC_MAXW = /max-width\s*:\s*(?!var\()(\d{3,4})px/gi;
const BANG = /!important/gi;

function styleOf(html: string) {
  return html.match(/<style[\s\S]*?<\/style>/gi)?.join("\n") ?? "";
}

export type ComplianceInput = {
  html: string;
  tokens: ProjectDesignTokens;
  constraints?: VisualConstraints;
  /** blueprint canônico: sequência de kinds esperada na home */
  blueprintKinds?: string[];
  /** fingerprints do plano canônico (plan ↔ tokens) */
  planFingerprint?: string;
  tokenFingerprint?: string;
  /** projeto legado explicitamente isolado (não vira erro, vira aviso) */
  legacy?: boolean;
};

export function auditVisualCompliance(input: ComplianceInput): ComplianceReport {
  const { html, tokens, constraints } = input;
  const findings: ComplianceFinding[] = [];
  const checked = ["plan↔tokens", "tokens↔css", "tokens↔dom", "constraints↔dom", "renderer-bypass", "legacy-authority"];
  const style = styleOf(html);
  const inline = [...html.matchAll(/style\s*=\s*"([^"]*)"/gi)].map((m) => m[1]).join(";");
  const all = `${style}\n${inline}`;
  const push = (f: ComplianceFinding) => findings.push(f);

  /* 1) plan ↔ tokens */
  if (input.tokenFingerprint && input.tokenFingerprint !== tokens.fingerprint) {
    push({
      category: "token-mismatch",
      code: "TOKEN_FINGERPRINT_MISMATCH",
      severity: "error",
      message: "o fingerprint de tokens do plano não corresponde aos tokens materializados",
    });
  }

  /* 2) tokens ↔ CSS — o CSS canônico precisa existir no artefato */
  const hasVars = /--nx-[a-z-]+\s*:/i.test(all);
  if (!hasVars) {
    push({
      category: "identity-drift",
      code: "TOKEN_CSS_MISSING",
      severity: "error",
      message: "o artefato não publica as variáveis --nx-* do projeto (identidade não materializada)",
    });
  }

  /* 3) fonte do projeto precisa aparecer */
  const fam = tokens.typography.displayFamily;
  if (fam && !new RegExp(fam.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(html)) {
    push({
      category: "identity-drift",
      code: "FONT_IDENTITY_DRIFT",
      severity: "error",
      message: `a família de display do projeto ("${fam}") não aparece no artefato`,
    });
  }

  /* 4) valores visuais hardcoded (identidade fora dos tokens) */
  const fonts = [...all.matchAll(HARDCODED_FONTS)].map((m) => m[1].trim());
  for (const f of fonts) {
    const isProjectFont =
      f.toLowerCase().includes(tokens.typography.displayFamily.toLowerCase()) ||
      f.toLowerCase().includes(tokens.typography.bodyFamily.toLowerCase()) ||
      /^(system-ui|inherit|monospace|ui-monospace)/i.test(f);
    if (!isProjectFont) {
      push({
        category: "hardcoded-visual-value",
        code: "HARDCODED_FONT",
        severity: input.legacy ? "warning" : "error",
        message: "família tipográfica fixa fora dos tokens do projeto",
        evidence: f.slice(0, 80),
      });
    }
  }
  const radii = [...all.matchAll(NUMERIC_RADIUS)].map((m) => Number(m[1]));
  if (radii.some((r) => r >= 12) && Number.parseFloat(tokens.shape.cardRadius) === 0) {
    push({
      category: "identity-drift",
      code: "HARDCODED_RADIUS",
      severity: "error",
      message: "raio numérico contradiz o token de forma do projeto",
    });
  }
  const widths = [...all.matchAll(NUMERIC_MAXW)].map((m) => Number(m[1]));
  if (widths.length && !/--nx-container/i.test(all)) {
    push({
      category: "hardcoded-visual-value",
      code: "HARDCODED_CONTAINER",
      severity: "warning",
      message: "largura de container fixa sem referência ao token de container",
      evidence: String(widths[0]),
    });
  }

  /* 5) renderer bypass — !important artístico no artefato gerado */
  const bangs = all.match(BANG)?.length ?? 0;
  const allowedBang = /animation\s*:\s*none\s*!important|transition\s*:\s*none\s*!important/gi;
  const allowed = all.match(allowedBang)?.length ?? 0;
  if (bangs > allowed) {
    push({
      category: "renderer-bypass",
      code: "IMPORTANT_OVERRIDE",
      severity: "error",
      message: "CSS com !important sobrepondo a autoridade dos tokens",
      evidence: `${bangs - allowed} ocorrência(s)`,
    });
  }

  /* 6) legacy visual authority */
  if (!input.legacy && /font-family\s*:\s*['"]?Inter['"]?/i.test(all) && !/inter/i.test(fam)) {
    push({
      category: "legacy-visual-authority",
      code: "LEGACY_DEFAULT_FONT",
      severity: "error",
      message: "fonte default legada (Inter) aplicada sem autoridade do plano",
    });
  }

  /* 7) constraints ↔ DOM (delegado ao fidelity gate, que já inspeciona o HTML) */
  const fidelity = auditDesignTokenFidelity(html, tokens, constraints);
  for (const v of fidelity.violations) {
    push({
      category: v.code.startsWith("CONSTRAINT") ? "constraint-violation" : "identity-drift",
      code: v.code,
      severity: v.severity === "error" ? "error" : "warning",
      message: v.message,
    });
  }

  /* 8) blueprint ↔ DOM */
  if (input.blueprintKinds?.length) {
    checked.push("blueprint↔dom");
    const domKinds = [...html.matchAll(/data-kind\s*=\s*"([^"]+)"/gi)].map((m) => m[1]);
    const missing = input.blueprintKinds.filter((k) => !domKinds.includes(k));
    if (missing.length) {
      push({
        category: "blueprint-drift",
        code: "BLUEPRINT_SECTION_MISSING",
        severity: "warning",
        message: `seções do blueprint ausentes no DOM: ${missing.join(", ")}`,
      });
    }
  }

  const authorities = [
    ...(hasVars ? ["canonical-visual-plan/tokens"] : []),
    ...(input.blueprintKinds?.length ? ["architecture-director/blueprint"] : []),
    ...(/data-kind=/.test(html) ? ["renderer-registry"] : []),
  ];
  const unauthorizedAuthorities = [
    ...new Set(
      findings
        .filter((f) =>
          ["hardcoded-visual-value", "legacy-visual-authority", "renderer-bypass"].includes(f.category),
        )
        .map((f) => f.code),
    ),
  ];

  const errors = findings.filter((f) => f.severity === "error").length;
  const warns = findings.length - errors;
  return {
    ok: errors === 0,
    score: Math.max(0, 100 - errors * 20 - warns * 5),
    findings,
    checked,
    authorities,
    unauthorizedAuthorities,
  };
}
