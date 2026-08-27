/**
 * NEXORA — DESIGN TOKEN FIDELITY GATE.
 *
 * Verifica se o resultado final respeita os TOKENS DAQUELE PROJETO.
 * NUNCA compara contra um template universal — a referência é sempre o próprio
 * projeto. Só detecta divergências grosseiras (o LLM pode variar detalhes).
 */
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

export function auditDesignTokenFidelity(html: string, t: ProjectDesignTokens): TokenFidelityReport {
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

  const errors = violations.filter((v) => v.severity === "error").length;
  const warns = violations.length - errors;
  const score = Math.max(0, 100 - errors * 18 - warns * 6);
  return { ok: errors === 0, score, violations, checked };
}
