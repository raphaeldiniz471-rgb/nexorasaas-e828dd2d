/**
 * NEXORA V7 — CHAT EDIT VISUAL SOVEREIGNTY.
 *
 * Fecha o último bypass conhecido: nenhuma edição visual moderna pode alterar
 * o DOM sem passar pelo CanonicalVisualPlan → ProjectDesignTokens → CSS.
 *
 *   CHAT REQUEST → INTENT → CURRENT PLAN → VISUAL CHANGE RESOLUTION
 *     → NEW PLAN VERSION → NEW TOKENS → RENDER → FIDELITY GATE
 *     → PERSIST → TELEMETRY
 *
 * Determinístico: mesma frase + mesmos tokens = mesmo resultado.
 */
import {
  tokensToProjectCss,
  visualFingerprint,
  type ProjectDesignTokens,
} from "../design-tokens";
import { auditDesignTokenFidelity, type TokenFidelityReport } from "../design-tokens/design-token-fidelity-gate";
import { repairVisualViolations } from "../design-tokens/visual-repair";
import {
  extractVisualConstraints,
  type VisualConstraints,
  type DimensionRule,
} from "../visual-intent/visual-constraints";
import { isSerifFamily } from "../design-tokens/constraint-resolver";
import type { EditIntent, VisualDimension } from "./edit-intent";

export const VISUAL_PLAN_STYLE_MARK = 'data-nx-visual-plan="1"';

export type VisualDelta = { dimension: VisualDimension; field: string; from: string; to: string };
export type ConstraintConflict = {
  dimension: VisualDimension;
  value: string;
  quote: string;
  resolution: "blocked" | "constraint-updated";
};

export type VisualChangeResolution = {
  tokens: ProjectDesignTokens;
  constraints: VisualConstraints;
  deltas: VisualDelta[];
  conflicts: ConstraintConflict[];
  changedDimensions: VisualDimension[];
  tokenFingerprintBefore: string;
  tokenFingerprintAfter: string;
  changed: boolean;
};

const deburr = (s: string): string =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

function clone(t: ProjectDesignTokens): ProjectDesignTokens {
  return {
    ...t,
    typography: { ...t.typography },
    layout: { ...t.layout },
    shape: { ...t.shape },
    imagery: { ...t.imagery },
    color: { ...t.color },
    motion: { ...t.motion },
    composition: { ...t.composition },
  };
}

function cloneConstraints(c: VisualConstraints): VisualConstraints {
  const dim = (r: DimensionRule): DimensionRule => ({
    required: [...r.required],
    forbidden: [...r.forbidden],
    preferred: [...r.preferred],
  });
  return {
    ...c,
    tokens: [...c.tokens],
    typography: dim(c.typography),
    shape: dim(c.shape),
    composition: dim(c.composition),
    motion: dim(c.motion),
    density: dim(c.density),
    imagery: dim(c.imagery),
    color: dim(c.color),
    shadow: dim(c.shadow),
    container: dim(c.container),
  };
}

/* ============================================================
 * 1. RESOLUÇÃO DA MUDANÇA VISUAL (prompt → tokens)
 * ============================================================ */

const RADIUS_PRESETS: Record<string, { name: ProjectDesignTokens["shape"]["radiusName"]; px: number }> = {
  none: { name: "none", px: 0 },
  subtle: { name: "subtle", px: 6 },
  medium: { name: "medium", px: 12 },
  rounded: { name: "rounded", px: 20 },
  pill: { name: "pill", px: 999 },
};

const SHADOWS: Record<ProjectDesignTokens["shape"]["shadowStrategy"], string> = {
  none: "none",
  subtle: "0 1px 2px rgba(0,0,0,.06)",
  soft: "0 8px 24px rgba(0,0,0,.10)",
  elevated: "0 18px 44px rgba(0,0,0,.16)",
  dramatic: "0 32px 80px rgba(0,0,0,.28)",
};

const RHYTHM_PADDING: Record<string, string> = {
  compact: "clamp(36px,4vw,56px)",
  dense: "clamp(28px,3vw,44px)",
  balanced: "clamp(56px,6vw,88px)",
  airy: "clamp(80px,8vw,120px)",
  editorial: "clamp(72px,7vw,112px)",
  dramatic: "clamp(104px,11vw,168px)",
};

/** Famílias reconhecidas explicitamente em pedidos de tipografia. */
const FONT_RE =
  /\b(?:fonte|tipografia|letra|font|typeface|tipografia)\s*(?:para|to|a|:|=)?\s*["“']?([A-Za-z][A-Za-z0-9 ]{2,28})["”']?/i;

function setRadius(t: ProjectDesignTokens, preset: keyof typeof RADIUS_PRESETS, deltas: VisualDelta[]): void {
  const p = RADIUS_PRESETS[preset]!;
  const px = `${p.px}px`;
  push(deltas, "radius", "shape.radiusName", t.shape.radiusName, p.name);
  t.shape.radiusName = p.name;
  t.shape.radius = px;
  t.shape.cardRadius = px;
  t.shape.buttonRadius = p.name === "pill" ? "999px" : px;
  t.shape.imageRadius = p.name === "pill" ? "24px" : px;
}

function push(deltas: VisualDelta[], dimension: VisualDimension, field: string, from: unknown, to: unknown): void {
  if (String(from) === String(to)) return;
  deltas.push({ dimension, field, from: String(from), to: String(to) });
}

/**
 * Deriva DETERMINISTICAMENTE a mudança de tokens pedida em linguagem natural.
 * Local (VISUAL_LOCAL) altera apenas a dimensão citada; global (VISUAL_GLOBAL)
 * recalcula as dimensões coerentes com a nova direção.
 */
export function deriveVisualDelta(
  prompt: string,
  base: ProjectDesignTokens,
  intent: EditIntent,
): { tokens: ProjectDesignTokens; deltas: VisualDelta[] } {
  const flat = deburr(prompt);
  const t = clone(base);
  const deltas: VisualDelta[] = [];
  const has = (re: RegExp) => re.test(flat);
  const negated = (re: RegExp) =>
    new RegExp(`\\b(sem|nao|no|sin|remov\\w*|tir\\w*|menos|zero)\\b[^.]{0,24}(?:${re.source})`).test(flat);

  /* ── RADIUS ─────────────────────────────────────────────────────────── */
  if (intent.dimensions.includes("radius")) {
    if (has(/\bquadrad\w*|sharp|reto\b/) || negated(/arredond\w*|rounded|cantos?/) || has(/menos arredond\w*/))
      setRadius(t, "none", deltas);
    else if (has(/\bpill|totalmente redond\w*|circular\b/)) setRadius(t, "pill", deltas);
    else if (has(/\barredond\w*|rounded|redondead\w*|cantos redondos\b/)) setRadius(t, "rounded", deltas);
  }

  /* ── SHADOW ─────────────────────────────────────────────────────────── */
  if (intent.dimensions.includes("shadow")) {
    const to: ProjectDesignTokens["shape"]["shadowStrategy"] = negated(/sombra|shadow/)
      ? "none"
      : has(/\bforte|dramatic\w*|marcad\w*|profund\w*\b/)
        ? "dramatic"
        : "soft";
    push(deltas, "shadow", "shape.shadowStrategy", t.shape.shadowStrategy, to);
    t.shape.shadowStrategy = to;
    t.shape.shadow = SHADOWS[to];
  }

  /* ── TIPOGRAFIA ─────────────────────────────────────────────────────── */
  if (intent.dimensions.includes("typography")) {
    const named = FONT_RE.exec(prompt)?.[1]?.trim();
    if (named && named.length >= 3 && !/tamanho|size|maior|menor/i.test(named)) {
      const family = named.replace(/\s+/g, " ");
      push(deltas, "typography", "typography.displayFamily", t.typography.displayFamily, family);
      t.typography.displayFamily = family;
      t.typography.family = family;
      push(deltas, "typography", "typography.bodyFamily", t.typography.bodyFamily, family);
      t.typography.bodyFamily = family;
    }
    if (has(/\bnegrito|bold|mais forte\b/)) {
      push(deltas, "typography", "typography.displayWeight", t.typography.displayWeight, 800);
      t.typography.displayWeight = 800;
    }
    if (has(/\bmais fina?|light|leve\b/)) {
      push(deltas, "typography", "typography.displayWeight", t.typography.displayWeight, 400);
      t.typography.displayWeight = 400;
    }
  }

  /* ── MOTION ─────────────────────────────────────────────────────────── */
  if (intent.dimensions.includes("motion")) {
    const to: ProjectDesignTokens["motion"]["profile"] = negated(/anima\w*|motion|movimento/)
      ? "none"
      : has(/\bforte|intens\w*|dramatic\w*|expressiv\w*\b/)
        ? "expressive"
        : "smooth";
    push(deltas, "motion", "motion.profile", t.motion.profile, to);
    t.motion.profile = to;
    t.motion.entrance = to === "none" ? "none" : t.motion.entrance === "none" ? "fade" : t.motion.entrance;
  }

  /* ── ESPAÇAMENTO / DENSIDADE ────────────────────────────────────────── */
  if (intent.dimensions.includes("spacing") || intent.dimensions.includes("density")) {
    const tighter = has(/\bmenos espac\w*|mais compact\w*|dens\w*|apertad\w*|tight\b/);
    const looser = has(/\bmais espac\w*|mais respiro|airy|espacos?o|arejad\w*|respir\w*\b/);
    if (tighter || looser) {
      const rhythm = tighter ? "compact" : "airy";
      push(deltas, "spacing", "layout.sectionRhythm", t.layout.sectionRhythm, rhythm);
      t.layout.sectionRhythm = rhythm as ProjectDesignTokens["layout"]["sectionRhythm"];
      t.layout.sectionPadding = RHYTHM_PADDING[rhythm]!;
      const density = tighter ? "high" : "low";
      push(deltas, "density", "layout.density", t.layout.density, density);
      t.layout.density = density as ProjectDesignTokens["layout"]["density"];
    }
  }

  /* ── ALINHAMENTO ────────────────────────────────────────────────────── */
  if (intent.dimensions.includes("alignment")) {
    const to = has(/\bcentraliz\w*|ao centro|centered|centrado\b/)
      ? "center"
      : has(/\ba direita|right\b/)
        ? "right"
        : has(/\ba esquerda|left\b/)
          ? "left"
          : null;
    if (to) {
      push(deltas, "alignment", "composition.alignment", t.composition.alignment, to);
      t.composition.alignment = to as ProjectDesignTokens["composition"]["alignment"];
    }
  }

  /* ── CONTAINER ──────────────────────────────────────────────────────── */
  if (intent.dimensions.includes("container")) {
    if (has(/\bfull[- ]?bleed|borda a borda|edge to edge\b/)) {
      push(deltas, "container", "layout.container", t.layout.container, "edge-to-edge");
      t.layout.container = "edge-to-edge";
      t.layout.bleed = true;
    } else if (has(/\bmais estreit\w*|contido|boxed\b/)) {
      push(deltas, "container", "layout.container", t.layout.container, "compact");
      t.layout.container = "compact";
      t.layout.containerWidth = "1040px";
      t.layout.bleed = false;
    }
  }

  /* ── DIREÇÕES GLOBAIS ───────────────────────────────────────────────── */
  if (intent.global) {
    if (has(/\bminimalist\w*|clean|limpo|enxut\w*\b/)) {
      setRadius(t, "subtle", deltas);
      push(deltas, "shadow", "shape.shadowStrategy", t.shape.shadowStrategy, "none");
      t.shape.shadowStrategy = "none";
      t.shape.shadow = SHADOWS.none;
      push(deltas, "density", "composition.whitespace", t.composition.whitespace, "generous");
      t.composition.whitespace = "generous";
      push(deltas, "motion", "motion.profile", t.motion.profile, "subtle");
      t.motion.profile = "subtle";
    }
    if (has(/\bpremium|luxuos\w*|sofisticad\w*|refinad\w*|elegante\b/)) {
      push(deltas, "spacing", "layout.sectionRhythm", t.layout.sectionRhythm, "editorial");
      t.layout.sectionRhythm = "editorial";
      t.layout.sectionPadding = RHYTHM_PADDING["editorial"]!;
      push(deltas, "typography", "typography.letterSpacing", t.typography.letterSpacing, "-0.02em");
      t.typography.letterSpacing = "-0.02em";
      push(deltas, "shadow", "shape.shadowStrategy", t.shape.shadowStrategy, "soft");
      t.shape.shadowStrategy = "soft";
      t.shape.shadow = SHADOWS.soft;
    }
    if (has(/\bagressiv\w*|aggressive|ousad\w*|impactante|brutal\w*\b/)) {
      push(deltas, "typography", "typography.displayWeight", t.typography.displayWeight, 900);
      t.typography.displayWeight = 900;
      push(deltas, "motion", "motion.profile", t.motion.profile, "dramatic");
      t.motion.profile = "dramatic";
      push(deltas, "density", "layout.density", t.layout.density, "high");
      t.layout.density = "high";
    }
    if (has(/\beditorial\b/)) {
      push(deltas, "composition", "layout.gridStrategy", t.layout.gridStrategy, "editorial");
      t.layout.gridStrategy = "editorial";
      push(deltas, "composition", "composition.sectionComposition", t.composition.sectionComposition, "editorial");
      t.composition.sectionComposition = "editorial";
      push(deltas, "composition", "composition.axis", t.composition.axis, "editorial");
      t.composition.axis = "editorial";
    }
  }

  return { tokens: t, deltas };
}

/* ============================================================
 * 2. CONSTRAINTS SOBREVIVEM À EDIÇÃO
 * ============================================================ */

type ConstraintCheck = { dimension: VisualDimension; ruleDim: keyof VisualConstraints; value: string; violated: boolean };

function constraintChecks(tokens: ProjectDesignTokens, c: VisualConstraints): ConstraintCheck[] {
  const fb = (dim: keyof VisualConstraints, v: string) =>
    ((c[dim] as DimensionRule | undefined)?.forbidden ?? []).includes(v);
  const num = (v: string) => Number.parseFloat(v) || 0;
  return [
    {
      dimension: "radius",
      ruleDim: "shape",
      value: "rounded",
      violated: fb("shape", "rounded") && num(tokens.shape.cardRadius) > 0,
    },
    {
      dimension: "radius",
      ruleDim: "shape",
      value: "pill",
      violated: fb("shape", "pill") && tokens.shape.radiusName === "pill",
    },
    {
      dimension: "shadow",
      ruleDim: "shadow",
      value: "shadow",
      violated: fb("shadow", "shadow") && tokens.shape.shadowStrategy !== "none",
    },
    {
      dimension: "typography",
      ruleDim: "typography",
      value: "serif",
      violated:
        fb("typography", "serif") &&
        (isSerifFamily(tokens.typography.displayFamily) || isSerifFamily(tokens.typography.bodyFamily)),
    },
    {
      dimension: "motion",
      ruleDim: "motion",
      value: "motion",
      violated: fb("motion", "motion") && tokens.motion.profile !== "none",
    },
    {
      dimension: "alignment",
      ruleDim: "composition",
      value: "centered",
      violated: fb("composition", "centered") && tokens.composition.alignment === "center",
    },
  ];
}

/** Remove `value` de forbidden e o promove a required (mudança intencional). */
function overrideConstraint(c: VisualConstraints, dim: keyof VisualConstraints, value: string, quote: string): void {
  const rule = c[dim] as DimensionRule;
  rule.forbidden = rule.forbidden.filter((v) => v !== value);
  if (!rule.required.includes(value)) rule.required.push(value);
  c.tokens = c.tokens.filter((t) => !(t.value === value && t.polarity === "forbidden"));
  c.tokens.push({ dimension: dim as never, value, polarity: "required", quote, matched: value });
}

/**
 * RESOLUÇÃO COMPLETA: prompt + intenção + plano atual → novos tokens.
 * `hard negative > edit preference`: uma restrição anterior só cai quando o
 * novo pedido a contradiz EXPLICITAMENTE (constraint required no novo prompt).
 */
export function resolveVisualChange(args: {
  prompt: string;
  intent: EditIntent;
  tokens: ProjectDesignTokens;
  constraints: VisualConstraints;
}): VisualChangeResolution {
  const before = args.tokens;
  const constraints = cloneConstraints(args.constraints);
  const incoming = extractVisualConstraints(args.prompt);
  const { tokens: candidate, deltas } = deriveVisualDelta(args.prompt, before, args.intent);
  const conflicts: ConstraintConflict[] = [];

  let resolved = candidate;
  for (const check of constraintChecks(candidate, constraints)) {
    if (!check.violated) continue;
    const explicit = ((incoming[check.ruleDim] as DimensionRule | undefined)?.required ?? []).includes(check.value);
    if (explicit) {
      overrideConstraint(constraints, check.ruleDim, check.value, args.prompt.slice(0, 160));
      conflicts.push({
        dimension: check.dimension,
        value: check.value,
        quote: args.prompt.slice(0, 160),
        resolution: "constraint-updated",
      });
      continue;
    }
    // BLOQUEIO: reverte apenas a dimensão que violaria a restrição anterior.
    const reverted = clone(resolved);
    if (check.dimension === "radius") {
      reverted.shape = { ...before.shape };
    } else if (check.dimension === "shadow") {
      reverted.shape.shadowStrategy = before.shape.shadowStrategy;
      reverted.shape.shadow = before.shape.shadow;
    } else if (check.dimension === "typography") {
      reverted.typography = { ...before.typography };
    } else if (check.dimension === "motion") {
      reverted.motion = { ...before.motion };
    } else if (check.dimension === "alignment") {
      reverted.composition.alignment = before.composition.alignment;
    }
    resolved = reverted;
    conflicts.push({
      dimension: check.dimension,
      value: check.value,
      quote: args.prompt.slice(0, 160),
      resolution: "blocked",
    });
  }

  const blockedDims = new Set(conflicts.filter((c) => c.resolution === "blocked").map((c) => c.dimension));
  const effectiveDeltas = deltas.filter((d) => !blockedDims.has(d.dimension));
  const fpBefore = visualFingerprint(before);
  const fpAfter = visualFingerprint(resolved);
  const finalTokens: ProjectDesignTokens = { ...resolved, fingerprint: fpAfter };

  return {
    tokens: finalTokens,
    constraints,
    deltas: effectiveDeltas,
    conflicts,
    changedDimensions: [...new Set(effectiveDeltas.map((d) => d.dimension))],
    tokenFingerprintBefore: fpBefore,
    tokenFingerprintAfter: fpAfter,
    changed: fpBefore !== fpAfter,
  };
}

/* ============================================================
 * 3. RENDER — o único canal por onde tokens viram CSS
 * ============================================================ */

/** Injeta/atualiza o bloco CSS derivado dos tokens (nunca `!important`). */
export function applyTokenCssToHtml(html: string, tokens: ProjectDesignTokens): string {
  const css = tokensToProjectCss(tokens).replace(/!\s*important/gi, "");
  const block = `<style ${VISUAL_PLAN_STYLE_MARK}>${css}</style>`;
  const existing = new RegExp(`<style ${VISUAL_PLAN_STYLE_MARK}>[\\s\\S]*?<\\/style>`, "i");
  if (existing.test(html)) return html.replace(existing, block);
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, `${block}</head>`);
  return html.replace(/<body([^>]*)>/i, `<body$1>${block}`);
}

/* ============================================================
 * 4. DETECTOR DE BYPASS (DOM alterado fora dos tokens)
 * ============================================================ */

export type VisualAuthorityViolation = {
  dimension: VisualDimension;
  message: string;
  domChanged: true;
  tokensChanged: false;
};

const DOM_SIGNATURE: Array<{ dimension: VisualDimension; extract: (html: string) => string }> = [
  {
    dimension: "radius",
    extract: (h) => [...h.matchAll(/border-radius\s*:\s*([^;"}]+)/gi)].map((m) => m[1]!.trim()).sort().join("|"),
  },
  {
    dimension: "shadow",
    extract: (h) => [...h.matchAll(/box-shadow\s*:\s*([^;"}]+)/gi)].map((m) => m[1]!.trim()).sort().join("|"),
  },
  {
    dimension: "typography",
    extract: (h) => [...h.matchAll(/font-family\s*:\s*([^;"}]+)/gi)].map((m) => m[1]!.trim()).sort().join("|"),
  },
  {
    dimension: "typeScale",
    extract: (h) => [...h.matchAll(/font-size\s*:\s*([^;"}]+)/gi)].map((m) => m[1]!.trim()).sort().join("|"),
  },
  {
    dimension: "spacing",
    extract: (h) => [...h.matchAll(/padding(?:-top|-bottom)?\s*:\s*([^;"}]+)/gi)].map((m) => m[1]!.trim()).sort().join("|"),
  },
  {
    dimension: "alignment",
    extract: (h) => [...h.matchAll(/text-align\s*:\s*([^;"}]+)/gi)].map((m) => m[1]!.trim()).sort().join("|"),
  },
  {
    dimension: "motion",
    extract: (h) => [...h.matchAll(/animation\s*:\s*([^;"}]+)/gi)].map((m) => m[1]!.trim()).sort().join("|"),
  },
];

/** Dimensões de token efetivamente alteradas entre dois conjuntos. */
export function changedTokenDimensions(a: ProjectDesignTokens, b: ProjectDesignTokens): Set<VisualDimension> {
  const out = new Set<VisualDimension>();
  if (a.shape.radius !== b.shape.radius || a.shape.radiusName !== b.shape.radiusName) out.add("radius");
  if (a.shape.shadowStrategy !== b.shape.shadowStrategy || a.shape.shadow !== b.shape.shadow) out.add("shadow");
  if (
    a.typography.displayFamily !== b.typography.displayFamily ||
    a.typography.bodyFamily !== b.typography.bodyFamily ||
    a.typography.displayWeight !== b.typography.displayWeight ||
    a.typography.letterSpacing !== b.typography.letterSpacing
  )
    out.add("typography");
  if (a.typography.displayScale !== b.typography.displayScale || a.typography.bodyScale !== b.typography.bodyScale)
    out.add("typeScale");
  if (a.layout.sectionPadding !== b.layout.sectionPadding || a.layout.sectionRhythm !== b.layout.sectionRhythm)
    out.add("spacing");
  if (a.layout.density !== b.layout.density) out.add("density");
  if (a.composition.alignment !== b.composition.alignment) out.add("alignment");
  if (a.motion.profile !== b.motion.profile) out.add("motion");
  if (a.layout.container !== b.layout.container || a.layout.bleed !== b.layout.bleed) out.add("container");
  if (a.layout.gridStrategy !== b.layout.gridStrategy || a.composition.axis !== b.composition.axis)
    out.add("composition");
  if (a.imagery.ratio !== b.imagery.ratio) out.add("imagery");
  return out;
}

/**
 * BYPASS PROTECTION: aparência mudou no DOM sem que os tokens correspondentes
 * mudassem → violação de autoridade visual (a edição é rejeitada).
 */
export function detectVisualAuthorityViolations(args: {
  htmlBefore: string;
  htmlAfter: string;
  tokensBefore: ProjectDesignTokens;
  tokensAfter: ProjectDesignTokens;
}): VisualAuthorityViolation[] {
  const tokenDims = changedTokenDimensions(args.tokensBefore, args.tokensAfter);
  const out: VisualAuthorityViolation[] = [];
  for (const probe of DOM_SIGNATURE) {
    const before = probe.extract(args.htmlBefore);
    const after = probe.extract(args.htmlAfter);
    if (before === after) continue;
    if (tokenDims.has(probe.dimension)) continue;
    out.push({
      dimension: probe.dimension,
      message: `DOM alterou "${probe.dimension}" sem alteração correspondente nos ProjectDesignTokens`,
      domChanged: true,
      tokensChanged: false,
    });
  }
  return out;
}

/* ============================================================
 * 5. FIDELITY GATE PÓS-EDIÇÃO
 * ============================================================ */

export type EditGateResult = {
  html: string;
  report: TokenFidelityReport;
  repairAttempts: number;
  repaired: string[];
  blocked: boolean;
};

/** EDIT → RENDER → GATE → REPAIR → GATE → (bloqueio se persistir inválido). */
export function runEditFidelityGate(
  html: string,
  tokens: ProjectDesignTokens,
  constraints: VisualConstraints | undefined,
  maxAttempts = 2,
): EditGateResult {
  let current = html;
  let report = auditDesignTokenFidelity(current, tokens, constraints);
  const repaired: string[] = [];
  let attempts = 0;
  while (!report.ok && attempts < maxAttempts) {
    attempts += 1;
    const repair = repairVisualViolations(current, report.violations, tokens, constraints);
    if (!repair.applied.length) break;
    repaired.push(...repair.applied);
    current = repair.html;
    report = auditDesignTokenFidelity(current, tokens, constraints);
  }
  return { html: current, report, repairAttempts: attempts, repaired, blocked: !report.ok };
}

/* ============================================================
 * 6. TELEMETRIA
 * ============================================================ */

export type ChatEditTelemetry = {
  chatEditId: string;
  projectId: string;
  planId: string | null;
  planVersionBefore: number;
  planVersionAfter: number;
  visualFingerprintBefore: string | null;
  visualFingerprintAfter: string | null;
  tokenFingerprintBefore: string | null;
  tokenFingerprintAfter: string | null;
  editType: EditIntent["type"];
  changedDimensions: VisualDimension[];
  constraintsApplied: string[];
  constraintConflicts: ConstraintConflict[];
  repairAttempts: number;
  regenerationAttempts: number;
  fidelityScore: number | null;
  violations: string[];
  visualAuthorityViolations: VisualAuthorityViolation[];
  blockedCssProperties: string[];
  legacy: boolean;
};
