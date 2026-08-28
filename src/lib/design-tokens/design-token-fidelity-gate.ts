/**
 * NEXORA — DESIGN TOKEN FIDELITY GATE.
 *
 * Verifica se o resultado final respeita os TOKENS DAQUELE PROJETO.
 * NUNCA compara contra um template universal — a referência é sempre o próprio
 * projeto. Só detecta divergências grosseiras (o LLM pode variar detalhes).
 */
import type { VisualConstraints } from "../visual-intent/visual-constraints";
import { isSerifFamily } from "./constraint-resolver";
import type { ProjectDesignTokens } from "./types";

export type TokenViolation = {
  code: string;
  message: string;
  severity: "warning" | "error";
};

export type TokenFidelityReport = {
  ok: boolean;
  score: number;
  violations: TokenViolation[];
  checked: string[];
};

const num = (v: string | undefined) => (v ? Number.parseFloat(v) : NaN);

export function auditDesignTokenFidelity(
  html: string,
  t: ProjectDesignTokens,
  constraints?: VisualConstraints,
): TokenFidelityReport {
  const violations: TokenViolation[] = [];
  const checked = ["container", "sectionRhythm", "fontFamily", "fontScale", "radius", "imageRatio", "gridStrategy", "motionProfile"];
  const h = html || "";
  const style = h.match(/<style[\s\S]*?<\/style>/gi)?.join("\n") ?? "";
  const all = `${style}\n${h}`;

  const push = (code: string, message: string, severity: TokenViolation["severity"] = "error") =>
    violations.push({ code, message, severity });

  // 1) CONTAINER — nenhum projeto pode ser forçado a 1180px se seu token difere.
  const wantsWide = t.layout.container === "wide" || t.layout.container === "ultrawide" || t.layout.container === "edge-to-edge";
  if (wantsWide && /max-width\s*:\s*1180px/i.test(all) && !all.includes("--nx-container")) {
    push("CONTAINER_MISMATCH", `container=${t.layout.container} mas o CSS impõe 1180px`);
  }

  // 2) RITMO — radius 0/tokens compactos vs padding universal antigo.
  if (/padding\s*:\s*clamp\(72px,\s*9vw,\s*128px\)\s*!important/i.test(all)) {
    push("UNIVERSAL_RHYTHM", "ritmo vertical universal !important detectado");
  }

  // 3) FONTE — a família escolhida precisa existir no documento.
  const fam = t.typography.displayFamily;
  if (fam && fam.toLowerCase() !== "inter" && !new RegExp(fam.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(all)) {
    push("FONT_MISSING", `direção escolheu "${fam}" e o HTML final não referencia essa família`);
  }

  // 4) ESCALA — display grande não pode virar título minúsculo.
  if (/clamp\(\s*48px/.test(t.typography.displayScale)) {
    const sizes = [...all.matchAll(/font-size\s*:\s*clamp\(\s*(\d+)px/gi)].map((m) => Number(m[1]));
    if (sizes.length && Math.max(...sizes) < 32) {
      push("SCALE_MISMATCH", "escala display exigida, mas nenhum título grande no resultado", "warning");
    }
  }

  // 5) RADIUS — token 0 vs cantos arredondados grosseiros.
  const radius = num(t.shape.radius);
  if (radius === 0) {
    const radii = [...all.matchAll(/border-radius\s*:\s*(\d+)px/gi)].map((m) => Number(m[1]));
    if (radii.some((r) => r >= 12)) push("RADIUS_MISMATCH", "radius=0 na direção, mas o DOM aplica cantos arredondados");
  }
  if (radius >= 20 && /border-radius\s*:\s*0(px)?\b/i.test(all)) {
    push("RADIUS_MISMATCH", "radius arredondado na direção, mas o DOM zera os cantos", "warning");
  }

  // 6) IMAGE RATIO — ratio declarado precisa aparecer quando há imagem.
  if (/<img|<picture/i.test(all) && t.imagery.ratio !== "auto") {
    if (!all.includes("--nx-image-ratio") && !all.includes(t.imagery.ratio.replace(/\s/g, ""))) {
      push("IMAGE_RATIO_DRIFT", `ratio ${t.imagery.ratioName} não expresso no resultado`, "warning");
    }
  }

  // 7) GRID — estratégia de coluna única não pode virar grid auto-fit.
  if ((t.layout.gridStrategy === "single-column" || t.layout.gridStrategy === "stacked") && /repeat\(auto-fit,\s*minmax\(2[0-9]0px/i.test(all)) {
    push("GRID_MISMATCH", "estratégia de coluna única substituída por grid auto-fit", "warning");
  }

  // 8) MOTION — motion=none não pode ter animação.
  if (t.motion.profile === "none" && /@keyframes|animation\s*:/i.test(all) && !/animation:none/i.test(all)) {
    push("MOTION_MISMATCH", "direção pediu ausência de motion, mas há animação no resultado");
  }

  // 9) CONSTRAINT COMPLIANCE — restrição explícita do usuário é lei.
  if (constraints && constraints.tokens.length) {
    checked.push("userConstraints");
    const fb = (dim: keyof VisualConstraints, v: string) =>
      (constraints[dim] as { forbidden?: string[] })?.forbidden?.includes(v) ?? false;
    const rq = (dim: keyof VisualConstraints, v: string) =>
      (constraints[dim] as { required?: string[] })?.required?.includes(v) ?? false;

    if (fb("typography", "serif")) {
      if (isSerifFamily(t.typography.displayFamily) || isSerifFamily(t.typography.bodyFamily))
        push("CONSTRAINT_SERIF_FORBIDDEN", "usuário proibiu serif, mas os tokens usam família serifada");
      if (/font-family\s*:[^;}]*serif/i.test(style) && !/sans-serif/i.test(style))
        push("CONSTRAINT_SERIF_FORBIDDEN_CSS", "usuário proibiu serif, mas o CSS final declara serif");
    }
    if (rq("typography", "serif") && !isSerifFamily(t.typography.displayFamily))
      push("CONSTRAINT_SERIF_REQUIRED", "usuário exigiu serif e a família de display não é serifada");

    if (fb("shape", "rounded") || fb("shape", "pill") || rq("shape", "sharp")) {
      if (num(t.shape.cardRadius) > 0 || num(t.shape.buttonRadius) > 0)
        push("CONSTRAINT_ROUNDED_FORBIDDEN", "usuário pediu componentes retos, mas os tokens arredondam");
      if (/border-radius\s*:\s*(\d{2,})px|border-radius\s*:\s*999px/i.test(all))
        push("CONSTRAINT_ROUNDED_FORBIDDEN_CSS", "usuário pediu componentes retos, mas o CSS final arredonda");
    }
    if (rq("shape", "rounded") && num(t.shape.cardRadius) === 0)
      push("CONSTRAINT_ROUNDED_REQUIRED", "usuário exigiu cantos arredondados e os tokens zeram o radius");

    if (fb("motion", "motion") && t.motion.profile !== "none")
      push("CONSTRAINT_MOTION_FORBIDDEN", "usuário proibiu animação e o perfil de motion não é none");
    if (rq("motion", "strong-motion") && (t.motion.profile === "none" || t.motion.profile === "subtle"))
      push("CONSTRAINT_MOTION_REQUIRED", "usuário exigiu motion forte e o perfil aplicado é fraco");

    if ((rq("density", "dense") || rq("composition", "dense-grid")) && (t.layout.density === "ultra-low" || t.layout.density === "low"))
      push("CONSTRAINT_DENSITY", "usuário exigiu densidade alta e o layout ficou espaçado");
    if (rq("composition", "dense-grid") && t.layout.gridStrategy !== "dense-grid")
      push("CONSTRAINT_GRID", "usuário exigiu grid denso e a estratégia aplicada é outra");
    if (rq("composition", "asymmetric") && t.composition.asymmetry < 0.5)
      push("CONSTRAINT_ASYMMETRY", "usuário exigiu assimetria e a composição ficou simétrica");
    if (fb("composition", "extreme-whitespace") && t.composition.whitespace === "extreme")
      push("CONSTRAINT_WHITESPACE", "usuário recusou whitespace extremo e o layout aplicou espaço extremo");
    if (fb("color", "gradient") && /linear-gradient|radial-gradient/i.test(all))
      push("CONSTRAINT_GRADIENT_CSS", "usuário proibiu gradiente e o CSS final aplica gradiente");
  }

  const errors = violations.filter((v) => v.severity === "error").length;
  const warns = violations.length - errors;
  const score = Math.max(0, 100 - errors * 18 - warns * 6);
  /* ── V6: SOMBRA / SANGRIA / EIXO / PILL ─────────────────────────────── */
  if (c) {
    const shadowForbidden = c.shadow?.forbidden?.length > 0;
    if (shadowForbidden) {
      checked.push("constraint:shadow");
      if (tokens.shape.shadowStrategy !== "none")
        violations.push({ code: "CONSTRAINT_SHADOW", detail: "sombra aplicada mesmo com sombras proibidas", severity: "high" });
      if (/box-shadow\s*:\s*(?!none)/i.test(html))
        violations.push({ code: "CONSTRAINT_SHADOW_CSS", detail: "box-shadow presente no CSS final", severity: "high" });
    }
    if (c.shape?.forbidden?.includes("pill")) {
      checked.push("constraint:pill");
      if (/border-radius\s*:\s*(999|9999)px/i.test(html) || /rounded-full/.test(html))
        violations.push({ code: "CONSTRAINT_PILL", detail: "raio pill presente com pill proibido", severity: "high" });
    }
    if (c.container?.required?.includes("full-bleed")) {
      checked.push("constraint:full-bleed");
      if (!tokens.layout.bleed || tokens.layout.container !== "edge-to-edge")
        violations.push({ code: "CONSTRAINT_FULL_BLEED", detail: "full-bleed exigido mas container permanece contido", severity: "high" });
    }
    if (c.composition?.required?.includes("asymmetric")) {
      checked.push("constraint:axis");
      if (tokens.composition.axis === "symmetric")
        violations.push({ code: "CONSTRAINT_AXIS", detail: "eixo simétrico com assimetria exigida", severity: "high" });
    }
    if (c.composition?.forbidden?.includes("centered")) {
      checked.push("constraint:centered-hero");
      if (tokens.composition.alignment === "center" || tokens.composition.heroComposition === "minimal")
        violations.push({ code: "CONSTRAINT_CENTERED_HERO", detail: "hero centralizado com centralização proibida", severity: "medium" });
    }
  }

  return { ok: errors === 0, score, violations, checked };
}
