/**
 * NEXORA V9 — FINGERPRINT DE RUNTIME.
 *
 * Independente do plano, dos tokens e da arquitetura: mede SOMENTE o que o
 * runtime produziu (estilo efetivo + estrutura efetiva). Serve como prova
 * externa de diferenciação — nunca substitui os fingerprints canônicos.
 */
import { firstPx, fontStack, hasAnimation, hasShadow, type RuntimeNode, type RuntimeSnapshot } from "./computed-style-auditor";

function hash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    h1 = (h1 ^ input.charCodeAt(i)) >>> 0;
    h1 = Math.imul(h1, 16777619) >>> 0;
    h2 = (Math.imul(h2 ^ input.charCodeAt(i), 2246822519) + i) >>> 0;
  }
  return `${h1.toString(36)}${h2.toString(36)}`;
}

const mode = (values: string[]): string => {
  const count = new Map<string, number>();
  for (const v of values) if (v) count.set(v, (count.get(v) ?? 0) + 1);
  let best = "";
  let n = -1;
  for (const [v, c] of count) if (c > n || (c === n && v < best)) [best, n] = [v, c];
  return best;
};

const median = (values: number[]): number => {
  const ok = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!ok.length) return NaN;
  return ok[Math.floor(ok.length / 2)];
};

export type RuntimeDimensions = {
  displayFont: string;
  bodyFont: string;
  displaySize: string;
  displayWeight: string;
  lineHeight: string;
  letterSpacing: string;
  containerWidth: string;
  sectionPadding: string;
  gridColumns: string;
  gap: string;
  radius: string;
  shadow: string;
  imageRatio: string;
  imageFit: string;
  alignment: string;
  motion: string;
  sectionSequence: string;
  variantSequence: string;
  depthProfile: string;
};

export type RuntimeFingerprint = {
  hash: string;
  dimensions: RuntimeDimensions;
  tokens: string[];
  sections: Array<{ kind: string; variant: string | null; align: string; padding: string }>;
};

function sectionNodes(nodes: RuntimeNode[]): RuntimeNode[] {
  return nodes.filter((n) => n.tag === "section" || n.kind);
}

export function computeRuntimeFingerprint(snapshot: RuntimeSnapshot): RuntimeFingerprint {
  const nodes = snapshot.nodes;
  const headings = nodes.filter((n) => n.tag === "h1" || n.tag === "h2");
  const h1 = nodes.find((n) => n.tag === "h1");
  const body = nodes.find((n) => n.tag === "p") ?? nodes.find((n) => n.tag === "body") ?? nodes[0];
  const sections = sectionNodes(nodes);
  const grids = nodes.filter((n) => (n.style["display"] ?? "").includes("grid"));
  const cards = nodes.filter((n) => n.classes.some((c) => /card/i.test(c)) || n.kind === "card");
  const images = nodes.filter((n) => n.tag === "img" || n.tag === "figure" || n.tag === "picture");

  const displayFont = fontStack(h1?.style["font-family"] ?? headings[0]?.style["font-family"]).resolved || "NOT_MEASURED";
  const bodyFont = fontStack(body?.style["font-family"]).resolved || "NOT_MEASURED";
  const displaySize = h1?.style["font-size"] ?? "NOT_MEASURED";
  const containerWidth = mode(nodes.map((n) => n.style["max-width"] ?? "").filter((v) => v && v !== "none" && v !== "100%")) || "NOT_MEASURED";
  const sectionPadding = mode(sections.map((s) => s.style["padding"] ?? "")) || "NOT_MEASURED";
  const gridColumns = mode(grids.map((g) => g.style["grid-template-columns"] ?? "")) || "none";
  const gap = mode([...grids, ...cards].map((g) => g.style["gap"] ?? "")) || "none";
  const radiusPx = median([...cards, ...images].map((n) => firstPx(n.style["border-radius"])));
  const shadowNodes = cards.length ? cards : nodes;
  const shadow = shadowNodes.some((n) => hasShadow(n.style["box-shadow"])) ? mode(shadowNodes.map((n) => n.style["box-shadow"] ?? "").filter((v) => v !== "none")) : "none";
  const imageRatio = mode(images.map((n) => n.style["aspect-ratio"] ?? "")) || "auto";
  const imageFit = mode(images.map((n) => n.style["object-fit"] ?? "")) || "fill";
  const alignment = mode(sections.map((s) => s.style["text-align"] ?? "")) || "start";
  const motion = nodes.some((n) => hasAnimation(n.style)) ? "animated" : "static";

  const sectionList = sections.map((s) => ({
    kind: s.kind ?? s.classes.find((c) => /hero|feature|price|faq|cta|gallery|about|contact/i.test(c)) ?? s.tag,
    variant: s.variant,
    align: s.style["text-align"] ?? "start",
    padding: s.style["padding"] ?? "",
  }));

  const dimensions: RuntimeDimensions = {
    displayFont,
    bodyFont,
    displaySize,
    displayWeight: h1?.style["font-weight"] ?? "NOT_MEASURED",
    lineHeight: h1?.style["line-height"] ?? "NOT_MEASURED",
    letterSpacing: h1?.style["letter-spacing"] ?? "NOT_MEASURED",
    containerWidth,
    sectionPadding,
    gridColumns,
    gap,
    radius: Number.isFinite(radiusPx) ? `${radiusPx}px` : "NOT_MEASURED",
    shadow,
    imageRatio,
    imageFit,
    alignment,
    motion,
    sectionSequence: sectionList.map((s) => s.kind).join(">") || "NOT_MEASURED",
    variantSequence: sectionList.map((s) => s.variant ?? "-").join(">") || "NOT_MEASURED",
    depthProfile: `${Math.max(0, ...nodes.map((n) => n.depth))}/${sections.length}/${cards.length}/${images.length}`,
  };

  const tokens = Object.entries(dimensions).map(([k, v]) => `${k}:${v}`);
  return { hash: hash(tokens.join("|")), dimensions, tokens, sections: sectionList };
}

/** 0 = idênticos · 1 = totalmente diferentes (por dimensão de runtime). */
export function runtimeDistance(a: RuntimeFingerprint, b: RuntimeFingerprint): number {
  const keys = Object.keys(a.dimensions) as Array<keyof RuntimeDimensions>;
  const diff = keys.reduce((acc, k) => acc + (a.dimensions[k] === b.dimensions[k] ? 0 : 1), 0);
  return Number((diff / keys.length).toFixed(3));
}

/** Dimensões que ficaram idênticas entre duas execuções. */
export function convergedDimensions(a: RuntimeFingerprint, b: RuntimeFingerprint): string[] {
  const keys = Object.keys(a.dimensions) as Array<keyof RuntimeDimensions>;
  return keys.filter((k) => a.dimensions[k] === b.dimensions[k]);
}
