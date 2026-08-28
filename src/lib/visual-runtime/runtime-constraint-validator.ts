/**
 * NEXORA V9 — VALIDAÇÃO DE RESTRIÇÕES NO RUNTIME.
 *
 * A restrição explícita do usuário é lei e precisa ser verdadeira no ESTILO
 * EFETIVO — não no CSS declarado. Cada violação carrega evidência real.
 */
import type { VisualConstraints } from "../visual-intent/visual-constraints";
import type { ProjectDesignTokens } from "../design-tokens/types";
import { isSerifFamily } from "../design-tokens/constraint-resolver";
import { firstPx, fontStack, hasAnimation, hasShadow, type RuntimeNode, type RuntimeSnapshot } from "./computed-style-auditor";

export type RuntimeViolation = {
  code: string;
  message: string;
  severity: "error" | "warning";
  evidence: string;
};

export type RuntimeValidationReport = {
  ok: boolean;
  score: number;
  violations: RuntimeViolation[];
  checked: string[];
  measured: Record<string, string>;
};

const has = (c: VisualConstraints | undefined, dim: keyof VisualConstraints, kind: "required" | "forbidden", value: string) =>
  Boolean(c && (c[dim] as { required?: string[]; forbidden?: string[] } | undefined)?.[kind]?.includes(value));

const ev = (n: RuntimeNode | undefined, prop: string) =>
  n ? `${n.tag}${n.classes[0] ? "." + n.classes[0] : ""} { ${prop}: ${n.style[prop] ?? "?"} }` : "sem elemento medido";

export function validateRuntimeConstraints(
  snapshot: RuntimeSnapshot,
  tokens: ProjectDesignTokens,
  constraints?: VisualConstraints,
): RuntimeValidationReport {
  const violations: RuntimeViolation[] = [];
  const checked: string[] = ["typography", "radius", "shadow", "motion", "alignment", "container", "grid", "imagery"];
  const measured: Record<string, string> = {};
  const nodes = snapshot.nodes;
  const push = (code: string, message: string, evidence: string, severity: RuntimeViolation["severity"] = "error") =>
    violations.push({ code, message, evidence, severity });

  const h1 = nodes.find((n) => n.tag === "h1");
  const paragraphs = nodes.filter((n) => n.tag === "p");
  const sections = nodes.filter((n) => n.tag === "section" || n.kind);
  const cards = nodes.filter((n) => n.classes.some((c) => /card/i.test(c)) || n.kind === "card");
  const images = nodes.filter((n) => n.tag === "img" || n.tag === "figure" || n.tag === "picture");
  const grids = nodes.filter((n) => (n.style["display"] ?? "").includes("grid"));

  /* 1) TIPOGRAFIA — a família decidida precisa ser a família aplicada. */
  const displayFamily = fontStack(h1?.style["font-family"]).resolved;
  measured["displayFont"] = displayFamily || "NOT_MEASURED";
  if (displayFamily && tokens.typography.displayFamily && displayFamily.toLowerCase() !== tokens.typography.displayFamily.toLowerCase())
    push("RUNTIME_FONT_DRIFT", `tokens decidiram "${tokens.typography.displayFamily}" e o runtime aplicou "${displayFamily}"`, ev(h1, "font-family"));
  if (constraints && has(constraints, "typography", "forbidden", "serif") && isSerifFamily(displayFamily))
    push("RUNTIME_SERIF_FORBIDDEN", "usuário proibiu serif e o runtime renderizou serifada", ev(h1, "font-family"));
  if (constraints && has(constraints, "typography", "required", "serif") && displayFamily && !isSerifFamily(displayFamily))
    push("RUNTIME_SERIF_REQUIRED", "usuário exigiu serif e o runtime renderizou sem serifa", ev(h1, "font-family"));

  const h1Px = firstPx(h1?.style["font-size"]);
  measured["displaySize"] = h1?.style["font-size"] ?? "NOT_MEASURED";
  const wantedPx = firstPx(tokens.typography.displayScale);
  if (Number.isFinite(h1Px) && Number.isFinite(wantedPx) && h1Px < wantedPx * 0.55)
    push("RUNTIME_SCALE_COLLAPSE", `escala de display exigida (${tokens.typography.displayScale}) colapsou para ${h1?.style["font-size"]}`, ev(h1, "font-size"), "warning");

  /* 2) RADIUS */
  const radiusSample = [...cards, ...images];
  const maxRadius = Math.max(0, ...radiusSample.map((n) => firstPx(n.style["border-radius"]) || 0));
  measured["radius"] = radiusSample.length ? `${maxRadius}px` : "NOT_MEASURED";
  const tokenRadius = firstPx(tokens.shape.cardRadius);
  if (radiusSample.length) {
    if (tokenRadius === 0 && maxRadius >= 8)
      push("RUNTIME_RADIUS_DRIFT", `radius decidido 0 e runtime aplicou ${maxRadius}px`, ev(radiusSample[0], "border-radius"));
    if (tokenRadius >= 20 && maxRadius <= 2)
      push("RUNTIME_RADIUS_DRIFT", `radius arredondado decidido e runtime zerou os cantos`, ev(radiusSample[0], "border-radius"));
    if ((has(constraints, "shape", "forbidden", "rounded") || has(constraints, "shape", "required", "sharp")) && maxRadius > 2)
      push("RUNTIME_ROUNDED_FORBIDDEN", "usuário pediu componentes retos e o runtime arredonda", ev(radiusSample[0], "border-radius"));
    if (has(constraints, "shape", "forbidden", "pill") && maxRadius >= 400)
      push("RUNTIME_PILL_FORBIDDEN", "usuário proibiu formas pill e o runtime aplica raio total", ev(radiusSample[0], "border-radius"));
    if (has(constraints, "shape", "required", "rounded") && maxRadius < 4)
      push("RUNTIME_ROUNDED_REQUIRED", "usuário exigiu cantos arredondados e o runtime entregou cantos retos", ev(radiusSample[0], "border-radius"));
  }

  /* 3) SOMBRA */
  const shadowed = nodes.filter((n) => hasShadow(n.style["box-shadow"]));
  measured["shadowNodes"] = String(shadowed.length);
  if ((has(constraints, "shadow", "forbidden", "shadow") || has(constraints, "shadow", "forbidden", "dramatic-shadow")) && shadowed.length)
    push("RUNTIME_SHADOW_FORBIDDEN", `usuário proibiu sombras e ${shadowed.length} elementos têm box-shadow no runtime`, ev(shadowed[0], "box-shadow"));
  if (has(constraints, "shadow", "required", "dramatic-shadow") && !shadowed.length)
    push("RUNTIME_SHADOW_REQUIRED", "usuário exigiu sombras marcadas e nenhum elemento tem elevação no runtime", "box-shadow: none em toda a página");
  if (tokens.shape.shadowStrategy === "none" && shadowed.length > Math.max(2, nodes.length * 0.02))
    push("RUNTIME_SHADOW_DRIFT", "tokens decidiram ausência de elevação e o runtime aplica sombras", ev(shadowed[0], "box-shadow"), "warning");

  /* 4) MOTION */
  const animated = nodes.filter((n) => hasAnimation(n.style));
  measured["animatedNodes"] = String(animated.length);
  if (tokens.motion.profile === "none" && animated.length)
    push("RUNTIME_MOTION_DRIFT", "perfil de motion é none e o runtime anima elementos", ev(animated[0], "transition"));
  if (has(constraints, "motion", "forbidden", "motion") && animated.length)
    push("RUNTIME_MOTION_FORBIDDEN", "usuário proibiu animação e o runtime anima", ev(animated[0], "animation"));
  if (has(constraints, "motion", "required", "strong-motion") && !animated.length)
    push("RUNTIME_MOTION_REQUIRED", "usuário exigiu movimento forte e o runtime está totalmente estático", "animation/transition: none");

  /* 5) ALINHAMENTO / EIXO */
  const centered = sections.filter((s) => (s.style["text-align"] ?? "").includes("center"));
  measured["centeredSections"] = `${centered.length}/${sections.length}`;
  if (has(constraints, "composition", "forbidden", "centered") && sections.length && centered.length / sections.length > 0.5)
    push("RUNTIME_CENTERED_FORBIDDEN", "usuário recusou centralização e o runtime centraliza a maioria das seções", ev(centered[0], "text-align"));
  if (has(constraints, "composition", "required", "asymmetric") && sections.length && centered.length / sections.length > 0.6)
    push("RUNTIME_ASYMMETRY_MISSING", "usuário exigiu assimetria e o runtime entregou composição centrada", ev(centered[0], "text-align"));

  /* 6) CONTAINER / FULL-BLEED */
  const constrained = nodes.filter((n) => {
    const mw = n.style["max-width"];
    return mw && mw !== "none" && mw !== "100%" && firstPx(mw) > 0;
  });
  measured["containerWidth"] = constrained[0]?.style["max-width"] ?? "none";
  if (has(constraints, "container", "required", "full-bleed") && constrained.length > nodes.length * 0.3)
    push("RUNTIME_FULL_BLEED_MISSING", "usuário exigiu borda a borda e o runtime mantém container contido", ev(constrained[0], "max-width"));
  if (tokens.layout.bleed === false && !constrained.length && nodes.length > 5)
    push("RUNTIME_CONTAINER_MISSING", "tokens definiram container contido e o runtime não aplica largura máxima", "max-width ausente", "warning");

  /* 7) GRID / DENSIDADE */
  measured["gridColumns"] = grids[0]?.style["grid-template-columns"] ?? "none";
  if ((tokens.layout.gridStrategy === "single-column" || tokens.layout.gridStrategy === "stacked") && grids.some((g) => /repeat|,/.test(g.style["grid-template-columns"] ?? "")))
    push("RUNTIME_GRID_DRIFT", "estratégia de coluna única virou grid multi-coluna no runtime", ev(grids[0], "grid-template-columns"), "warning");

  /* 8) IMAGERY */
  if (images.length && tokens.imagery.ratio !== "auto") {
    const ratios = images.map((i) => i.style["aspect-ratio"] ?? "auto");
    measured["imageRatio"] = ratios[0];
    if (ratios.every((r) => r === "auto"))
      push("RUNTIME_IMAGE_RATIO_LOST", `ratio ${tokens.imagery.ratioName} decidido e nenhuma imagem aplica aspect-ratio no runtime`, ev(images[0], "aspect-ratio"), "warning");
  }

  /* 9) GRADIENTE */
  if (has(constraints, "color", "forbidden", "gradient")) {
    const grad = nodes.find((n) => /gradient/i.test(`${n.style["background"] ?? ""} ${n.style["background-image"] ?? ""}`));
    if (grad) push("RUNTIME_GRADIENT_FORBIDDEN", "usuário proibiu gradiente e o runtime aplica gradiente", ev(grad, "background-image"));
  }

  const errors = violations.filter((v) => v.severity === "error").length;
  const warns = violations.length - errors;
  return {
    ok: errors === 0,
    score: Math.max(0, 100 - errors * 18 - warns * 6),
    violations,
    checked,
    measured,
  };
}
