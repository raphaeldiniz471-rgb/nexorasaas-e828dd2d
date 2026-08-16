/**
 * NEXORA V3.0 — DESIGN QUALITY AUDIT
 *
 * 15 dimensões auditáveis sobre o plano real (blocos + visuais + tokens),
 * mais PREMIUM_PERCEPTION e AI_GENERATED_LOOK.
 *
 * Regra de honestidade: dimensão que não pode ser medida a partir do plano é
 * marcada NOT_VERIFIABLE e não entra na média.
 */
import type { DesignDirective } from "./design-directive.server";
import { directiveTokens } from "./design-directive.server";
import { rhythmMetrics, type SectionVisual } from "./section-layout-engine.server";

export type Severity = "NONE" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type Dimension = {
  name: string;
  score: number | "NOT_VERIFIABLE";
  evidence: string[];
  issues: string[];
  severity: Severity;
};

export type DesignAuditInput = {
  label: string;
  websiteType: string;
  niche?: string;
  page: string;
  kinds: string[];
  visuals: SectionVisual[];
  directive: DesignDirective;
  palette?: { bg: string; surface: string; text: string; muted: string; accent: string; accent2?: string };
};

export type DesignAuditResult = {
  label: string;
  page: string;
  websiteType: string;
  dimensions: Dimension[];
  designQualityScore: number;
  premiumPerceptionScore: number;
  aiGeneratedLookScore: number;
  signature: string;
  verdict: "PREMIUM" | "PROFISSIONAL" | "ACEITÁVEL" | "GENÉRICO";
};

const sev = (score: number): Severity =>
  score >= 95 ? "NONE" : score >= 85 ? "LOW" : score >= 70 ? "MEDIUM" : score >= 50 ? "HIGH" : "CRITICAL";

/* ---------- contraste WCAG ---------- */
function lum(hex: string): number {
  const h = hex.replace("#", "");
  const v = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const rgb = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255);
  const lin = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
export function contrastRatio(a: string, b: string): number {
  try {
    const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
    return Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
  } catch { return 0; }
}

export function auditDesignQuality(input: DesignAuditInput): DesignAuditResult {
  const { kinds, visuals, directive: d } = input;
  const m = rhythmMetrics(visuals);
  const tokens = directiveTokens(d);
  const dims: Dimension[] = [];
  const push = (name: string, score: number | "NOT_VERIFIABLE", evidence: string[], issues: string[]) =>
    dims.push({ name, score, evidence, issues, severity: score === "NOT_VERIFIABLE" ? "NONE" : sev(score) });

  /* 1. Visual Hierarchy */
  {
    const issues: string[] = [];
    let s = 100;
    const dominant = visuals.filter((v) => v.layout === "statement" || v.layout === "image-led" || v.tone === "inverted").length;
    if (dominant === 0) { s -= 25; issues.push("FLAT_HIERARCHY"); }
    if (dominant > 3) { s -= 15; issues.push("COMPETING_ELEMENTS"); }
    const ctas = kinds.filter((k) => k === "cta").length;
    if (ctas > 2) { s -= 15; issues.push("WEAK_PRIMARY_ACTION"); }
    if (kinds.length > 12) { s -= 12; issues.push("EXCESSIVE_VISUAL_NOISE"); }
    push("Visual Hierarchy", Math.max(0, s),
      [`elementos dominantes=${dominant}`, `seções=${kinds.length}`, `ctas=${ctas}`], issues);
  }

  /* 2. Typography */
  {
    const t = d.typography; const issues: string[] = []; let s = 100;
    const ratio = t.h1 / t.body;
    if (ratio < 2.2) { s -= 20; issues.push("WEAK_TYPE_CONTRAST"); }
    if (ratio > 5) { s -= 10; issues.push("OVERSIZED_DISPLAY_WITHOUT_PURPOSE"); }
    if (t.measureCh > 80) { s -= 15; issues.push("LINE_LENGTH_TOO_WIDE"); }
    if (t.lineHeightBody < 1.4) { s -= 15; issues.push("CRAMPED_LINE_HEIGHT"); }
    if (t.body < 15) { s -= 10; issues.push("BODY_TOO_SMALL"); }
    push("Typography", Math.max(0, s),
      [`h1/body=${ratio.toFixed(2)}`, `measure=${t.measureCh}ch`, `lh=${t.lineHeightBody}`], issues);
  }

  /* 3. Spacing */
  {
    const issues: string[] = []; let s = 100;
    const ys = visuals.map((v) => v.spacingY);
    const offGrid = ys.filter((y) => y % 8 !== 0).length;
    if (offGrid) { s -= Math.min(30, offGrid * 6); issues.push("INCONSISTENT_SPACING"); }
    const uniqueY = new Set(ys).size;
    if (uniqueY <= 1 && ys.length > 3) { s -= 12; issues.push("MECHANICAL_SPACING"); }
    if (Math.min(...ys, 999) < 48) { s -= 10; issues.push("CRAMPED_LAYOUT"); }
    if (Math.max(...ys, 0) > 220) { s -= 10; issues.push("EXCESSIVE_WHITESPACE"); }
    push("Spacing", Math.max(0, s),
      [`grid base=${d.spacing.base}px`, `sectionY=${[...new Set(ys)].join("/")}`], issues);
  }

  /* 4. Layout Composition */
  {
    const issues: string[] = []; let s = 100;
    if (m.unique < 3 && kinds.length >= 4) { s -= 25; issues.push("MONOTONOUS_COMPOSITION"); }
    if (m.consecutiveRepeats > 0) { s -= m.consecutiveRepeats * 10; issues.push("REPEATED_ADJACENT_LAYOUT"); }
    if (d.spacing.containerMax > 1500) { s -= 10; issues.push("CONTAINER_TOO_WIDE"); }
    push("Layout Composition", Math.max(0, s),
      [`formas únicas=${m.unique}`, `container=${d.spacing.containerMax}px`, `repetições adjacentes=${m.consecutiveRepeats}`], issues);
  }

  /* 5. Content Density */
  {
    const issues: string[] = []; let s = 100;
    const n = kinds.length;
    const state = n <= 3 ? "TOO_EMPTY" : n >= 13 ? "TOO_DENSE" : "BALANCED";
    if (state !== "BALANCED") { s -= 22; issues.push(state); }
    push("Content Density", Math.max(0, s), [`seções=${n}`, `estado=${state}`, `densidade=${d.density.value}`], issues);
  }

  /* 6. Component Quality */
  {
    const issues: string[] = []; let s = 100;
    if (d.cards.value === "avoid" && m.cardShare > 0) { s -= 30; issues.push("CARD_POLICY_VIOLATION"); }
    if (m.cardShare > 0.5) { s -= 25; issues.push("CARD_OVERUSE"); }
    if (d.visualProhibitions.includes("rounded") && tokens.radius.md !== 0) { s -= 30; issues.push("RADIUS_PROHIBITION_VIOLATION"); }
    if (d.visualProhibitions.includes("shadow") && tokens.shadow.md !== "none") { s -= 20; issues.push("SHADOW_PROHIBITION_VIOLATION"); }
    push("Component Quality", Math.max(0, s),
      [`cardShare=${(m.cardShare * 100).toFixed(0)}%`, `radius=${tokens.radius.md}px`], issues);
  }

  /* 7. Visual Rhythm */
  {
    const issues: string[] = []; let s = 100;
    if (m.toneChanges === 0 && visuals.length > 3) { s -= 20; issues.push("NO_TONAL_RHYTHM"); }
    if (m.cardShare > 0.6) { s -= 25; issues.push("INFINITE_CARD_SEQUENCE"); }
    if (m.consecutiveRepeats > 1) { s -= 15; issues.push("PATTERN_LOOP"); }
    push("Visual Rhythm", Math.max(0, s),
      [`mudanças tonais=${m.toneChanges}`, `sequência=${m.layouts.join(">")}`], issues);
  }

  /* 8. Contrast */
  {
    if (!input.palette) push("Contrast", "NOT_VERIFIABLE", ["paleta não fornecida ao plano"], []);
    else {
      const issues: string[] = []; let s = 100;
      const textBg = contrastRatio(input.palette.text, input.palette.bg);
      const mutedBg = contrastRatio(input.palette.muted, input.palette.bg);
      const accentBg = contrastRatio(input.palette.accent, input.palette.bg);
      if (textBg < 7) { s -= textBg < 4.5 ? 40 : 15; issues.push("TEXT_CONTRAST_LOW"); }
      if (mutedBg < 4.5) { s -= 20; issues.push("MUTED_CONTRAST_BELOW_AA"); }
      if (accentBg < 3) { s -= 15; issues.push("ACCENT_CONTRAST_LOW"); }
      push("Contrast", Math.max(0, s), [`text/bg=${textBg}`, `muted/bg=${mutedBg}`, `accent/bg=${accentBg}`], issues);
    }
  }

  /* 9. Brand Consistency */
  {
    const issues: string[] = []; let s = 100;
    const sources = [d.colorMode.source, d.emphasis.source, d.cards.source, d.radius.source];
    if (sources.every((x) => x === "default")) { s -= 30; issues.push("NO_BRAND_DIRECTION"); }
    if (d.accentUse.value === "expressive" && d.emphasis.value === "typographic") { s -= 8; issues.push("ACCENT_EMPHASIS_TENSION"); }
    push("Brand Consistency", Math.max(0, s),
      [`proveniência=${sources.join("/")}`, `sinais do usuário=${d.userStyleSignals.join(",") || "—"}`], issues);
  }

  /* 10. Image Usage */
  {
    const issues: string[] = []; let s = 100;
    if (d.imagery.value === "none" && m.mediaShare > 0) { s -= 35; issues.push("IMAGERY_PROHIBITION_VIOLATION"); }
    if (d.imagery.value === "led" && m.mediaShare < 0.3) { s -= 15; issues.push("IMAGERY_UNDERUSED_FOR_NICHE"); }
    if (m.mediaShare > 0.8) { s -= 18; issues.push("DECORATIVE_IMAGE_OVERLOAD"); }
    push("Image Usage", Math.max(0, s), [`mediaShare=${(m.mediaShare * 100).toFixed(0)}%`, `política=${d.imagery.value}`], issues);
  }

  /* 11. Responsive Quality (medível no plano: colunas × densidade) */
  {
    const issues: string[] = []; let s = 100;
    const wideGrids = visuals.filter((v) => v.columns >= 4).length;
    if (wideGrids && d.density.value !== "compact") { s -= 12; issues.push("GRID_TOO_WIDE_FOR_MOBILE"); }
    if (d.typography.display > 96) { s -= 10; issues.push("DISPLAY_OVERFLOW_RISK_MOBILE"); }
    if (d.spacing.gutter < 16) { s -= 8; issues.push("GUTTER_TOO_TIGHT"); }
    push("Responsive Quality", Math.max(0, s),
      [`grids>=4col=${wideGrids}`, `display=${d.typography.display}px`, `gutter=${d.spacing.gutter}px`], issues);
  }

  /* 12. Section Transitions */
  {
    const issues: string[] = []; let s = 100;
    const abrupt = visuals.filter((v, i) => i > 0 && v.tone === "inverted" && visuals[i - 1].tone === "inverted").length;
    if (abrupt) { s -= abrupt * 10; issues.push("HARSH_TRANSITION"); }
    if (m.toneChanges > visuals.length - 1) { s -= 10; issues.push("TOO_MANY_TRANSITIONS"); }
    push("Section Transitions", Math.max(0, s), [`transições=${m.toneChanges}/${Math.max(0, visuals.length - 1)}`], issues);
  }

  /* 13. CTA Quality */
  {
    const issues: string[] = []; let s = 100;
    const ctas = kinds.filter((k) => k === "cta");
    if (ctas.length > 2) { s -= 25; issues.push("CTA_REPETITION"); }
    const ctaVisual = visuals[kinds.indexOf("cta")];
    if (ctas.length && ctaVisual && ctaVisual.tone !== "accent" && ctaVisual.tone !== "inverted") { s -= 15; issues.push("CTA_LACKS_VISUAL_PRIORITY"); }
    push("CTA Quality", Math.max(0, s), [`ctas=${ctas.length}`, `tom do cta=${ctaVisual?.tone ?? "—"}`], issues);
  }

  /* 14. Navigation Quality */
  {
    push("Navigation Quality", "NOT_VERIFIABLE",
      ["navegação é materializada pelo renderer/shell, fora do plano de composição"], []);
  }

  /* 15. Overall Premium Perception (dimensão + score próprio) */
  const premium = (() => {
    let s = 100; const issues: string[] = [];
    if (m.cardShare > 0.4) { s -= 20; issues.push("CARD_DRIVEN_LOOK"); }
    if (m.unique < 4 && kinds.length >= 5) { s -= 15; issues.push("LOW_COMPOSITIONAL_REFINEMENT"); }
    if (d.density.value === "compact" && d.emphasis.value === "typographic") { s -= 8; issues.push("DENSITY_TONE_MISMATCH"); }
    if (d.typography.measureCh > 76) { s -= 8; issues.push("EDITORIAL_MEASURE_LOOSE"); }
    if (!d.userStyleSignals.length && d.colorMode.source === "websiteType" && d.emphasis.source === "websiteType") {
      s -= 10; issues.push("DIRECTION_NOT_CONTEXTUALIZED_BY_NICHE");
    }
    if (m.toneChanges >= 2 && m.unique >= 5) s += 5;
    push("Premium Perception", Math.max(0, Math.min(100, s)),
      [`formas únicas=${m.unique}`, `cardShare=${(m.cardShare * 100).toFixed(0)}%`, `direção=${d.rationale[0]}`], issues);
    return Math.max(0, Math.min(100, s));
  })();

  /* AI-GENERATED LOOK (quanto menor, melhor) */
  let ai = 0;
  const aiSignals: string[] = [];
  if (m.cardShare > 0.5) { ai += 25; aiSignals.push("EXCESSO_DE_CARDS"); }
  else if (m.cardShare > 0.34) { ai += 10; aiSignals.push("CARDS_ACIMA_DO_IDEAL"); }
  if (m.consecutiveRepeats > 0) { ai += 8 * m.consecutiveRepeats; aiSignals.push("LAYOUTS_REPETIDOS"); }
  if (kinds.slice(0, 3).join(">") === "hero>features>cta") { ai += 30; aiSignals.push("PADRAO_GENERICO_HERO_FEATURES_CTA"); }
  if (new Set(visuals.map((v) => v.spacingY)).size === 1 && visuals.length > 3) { ai += 8; aiSignals.push("SPACING_MECANICO"); }
  if (tokens.gradientAllowed && d.accentUse.value === "expressive" && d.emphasis.value !== "visual") { ai += 6; aiSignals.push("GRADIENTE_DECORATIVO"); }
  if (m.toneChanges === 0 && visuals.length > 3) { ai += 8; aiSignals.push("SUPERFICIE_UNIFORME"); }
  if (m.unique < 3 && kinds.length >= 4) { ai += 15; aiSignals.push("BAIXA_DIVERSIDADE_DE_FORMA"); }
  ai = Math.min(100, ai);

  const numeric = dims.filter((x) => typeof x.score === "number") as Array<Dimension & { score: number }>;
  const designQualityScore = Math.round((numeric.reduce((a, x) => a + x.score, 0) / numeric.length) * 100) / 100;

  const signature = `${input.websiteType}|${m.layouts.join(">")}|${d.colorMode.value}|${d.emphasis.value}|${d.cards.value}`;

  return {
    label: input.label,
    page: input.page,
    websiteType: input.websiteType,
    dimensions: dims,
    designQualityScore,
    premiumPerceptionScore: premium,
    aiGeneratedLookScore: ai,
    signature,
    verdict: designQualityScore >= 95 && premium >= 90 && ai <= 15 ? "PREMIUM"
      : designQualityScore >= 85 ? "PROFISSIONAL"
        : designQualityScore >= 70 ? "ACEITÁVEL" : "GENÉRICO",
  };
}

/** Similaridade de assinatura entre páginas (0 = distinto, 1 = idêntico). */
export function signatureSimilarity(a: string, b: string): number {
  const sa = new Set(a.split(/[|>]/).filter(Boolean));
  const sb = new Set(b.split(/[|>]/).filter(Boolean));
  const inter = [...sa].filter((x) => sb.has(x)).length;
  return Math.round((inter / new Set([...sa, ...sb]).size) * 1000) / 1000;
}
