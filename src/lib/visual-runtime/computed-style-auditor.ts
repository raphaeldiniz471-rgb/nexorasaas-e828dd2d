/**
 * NEXORA V9 — COMPUTED STYLE AUDITOR.
 *
 * Captura o estilo EFETIVO de cada elemento do site gerado.
 *  - navegador disponível  → `window.getComputedStyle` (fonte real)
 *  - sem navegador (worker/testes) → cascata determinística do `dom-lite`
 *
 * Nunca decide design. Apenas mede o que existe.
 */
import { matches, parseCss, parseDeclarations, parseHtml, type CssRule, type LiteNode } from "./dom-lite";

export const AUDITED_PROPERTIES = [
  "font-family",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "width",
  "max-width",
  "min-width",
  "padding",
  "margin",
  "gap",
  "display",
  "grid-template-columns",
  "flex-direction",
  "align-items",
  "justify-content",
  "border-radius",
  "box-shadow",
  "text-align",
  "aspect-ratio",
  "object-fit",
  "object-position",
  "opacity",
  "transform",
  "transition",
  "animation",
  "background",
  "background-image",
  "overflow",
] as const;

export type AuditedProperty = (typeof AUDITED_PROPERTIES)[number];
export type ComputedStyle = Partial<Record<AuditedProperty | string, string>>;

export type RuntimeNode = {
  index: number;
  tag: string;
  id: string;
  classes: string[];
  kind: string | null;
  purpose: string | null;
  variant: string | null;
  conversionRole: string | null;
  depth: number;
  style: ComputedStyle;
  vars: Record<string, string>;
};

export type RuntimeSnapshot = {
  source: "browser" | "dom-lite";
  nodes: RuntimeNode[];
  /** CSS agregado do documento (para evidências textuais) */
  cssText: string;
  fontFaces: string[];
  linkedFonts: string[];
  warnings: string[];
};

const INHERITED = new Set([
  "font-family",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "text-align",
  "color",
  "visibility",
]);

const INITIAL: Record<string, string> = {
  "font-weight": "400",
  "line-height": "normal",
  "letter-spacing": "normal",
  display: "block",
  "text-align": "start",
  "border-radius": "0px",
  "box-shadow": "none",
  animation: "none",
  transition: "none",
  transform: "none",
  opacity: "1",
  "object-fit": "fill",
  overflow: "visible",
  "max-width": "none",
  "min-width": "0px",
  width: "auto",
  padding: "0px",
  margin: "0px",
  gap: "normal",
  "aspect-ratio": "auto",
};

const LONGHAND_OF: Record<string, string[]> = {
  padding: ["padding-top", "padding-right", "padding-bottom", "padding-left"],
  margin: ["margin-top", "margin-right", "margin-bottom", "margin-left"],
  "border-radius": ["border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius"],
  gap: ["row-gap", "column-gap"],
  animation: ["animation-name", "animation-duration", "animation-timing-function"],
  transition: ["transition-property", "transition-duration"],
  font: ["font-family", "font-size", "font-weight", "line-height"],
};

function collectVars(node: LiteNode | null, cascade: Map<LiteNode, Record<string, string>>, rootVars: Record<string, string>): Record<string, string> {
  const chain: Array<Record<string, string>> = [rootVars];
  const stack: LiteNode[] = [];
  let cur = node;
  while (cur) {
    stack.unshift(cur);
    cur = cur.parent;
  }
  for (const n of stack) {
    const v = cascade.get(n);
    if (v) chain.push(v);
  }
  return Object.assign({}, ...chain);
}

/** Resolve `var(--x, fallback)` recursivamente (máx. 8 níveis). */
export function resolveVars(value: string, vars: Record<string, string>, depth = 0): string {
  if (depth > 8 || !value.includes("var(")) return value;
  const out = value.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g, (_m, name: string, fb: string | undefined) => {
    const v = vars[name];
    if (v !== undefined && v !== "") return v;
    return (fb ?? "").trim();
  });
  return resolveVars(out, vars, depth + 1);
}

type Winner = { value: string; important: boolean; specificity: number; order: number };

function applyDecl(map: Map<string, Winner>, prop: string, value: string, important: boolean, specificity: number, order: number) {
  const prev = map.get(prop);
  if (prev) {
    if (prev.important && !important) return;
    if (prev.important === important && prev.specificity > specificity) return;
    if (prev.important === important && prev.specificity === specificity && prev.order > order) return;
  }
  map.set(prop, { value, important, specificity, order });
  for (const long of LONGHAND_OF[prop] ?? []) {
    // shorthand define longhands somente quando não há longhand mais específica
    const p = map.get(long);
    if (!p || (!p.important && (p.specificity < specificity || (p.specificity === specificity && p.order < order))))
      map.set(long, { value, important, specificity, order });
  }
}

export type AuditOptions = {
  /** CSS extra (ex.: tokensToProjectCss) aplicado antes do CSS do documento */
  extraCss?: string;
  /** limita a auditoria à subárvore do site gerado */
  rootSelector?: string;
  maxNodes?: number;
};

/** Cascata determinística (sem navegador). */
export function auditComputedStyles(html: string, opts: AuditOptions = {}): RuntimeSnapshot {
  const warnings: string[] = [];
  const { all, styles } = parseHtml(html);
  const cssText = [opts.extraCss ?? "", ...styles].filter(Boolean).join("\n");
  const rules: CssRule[] = parseCss(cssText);
  const fontFaces = [...cssText.matchAll(/@font-face[\s\S]*?font-family\s*:\s*['"]?([^;'"]+)/gi)].map((m) => m[1].trim());
  const linkedFonts = [...html.matchAll(/<link[^>]+href="([^"]*fonts[^"]*)"/gi)].map((m) => m[1]);

  // 1) custom properties por elemento (+ :root)
  const rootVars: Record<string, string> = {};
  const varsByNode = new Map<LiteNode, Record<string, string>>();
  for (const r of rules) {
    const custom = r.decls.filter((d) => d.prop.startsWith("--"));
    if (!custom.length) continue;
    if (r.raw === ":root" || r.raw === "html" || r.raw === "*") {
      for (const d of custom) rootVars[d.prop] = d.value;
      continue;
    }
    for (const n of all) {
      if (!matches(n, r.selector)) continue;
      const bag = varsByNode.get(n) ?? {};
      for (const d of custom) bag[d.prop] = d.value;
      varsByNode.set(n, bag);
    }
  }
  for (const n of all) {
    if (!n.inline.includes("--")) continue;
    const bag = varsByNode.get(n) ?? {};
    for (const d of parseDeclarations(n.inline)) if (d.prop.startsWith("--")) bag[d.prop] = d.value;
    varsByNode.set(n, bag);
  }

  // 2) cascata de propriedades regulares
  const winners = new Map<LiteNode, Map<string, Winner>>();
  for (const r of rules) {
    const decls = r.decls.filter((d) => !d.prop.startsWith("--"));
    if (!decls.length) continue;
    for (const n of all) {
      if (!matches(n, r.selector)) continue;
      const map = winners.get(n) ?? new Map<string, Winner>();
      for (const d of decls) applyDecl(map, d.prop, d.value, d.important, r.selector.specificity, r.order);
      winners.set(n, map);
    }
  }
  for (const n of all) {
    if (!n.inline) continue;
    const map = winners.get(n) ?? new Map<string, Winner>();
    for (const d of parseDeclarations(n.inline)) {
      if (d.prop.startsWith("--")) continue;
      applyDecl(map, d.prop, d.value, d.important, 1000, 1e6 + n.index);
    }
    winners.set(n, map);
  }

  // 3) computa (herança + var())
  const limit = opts.maxNodes ?? 4000;
  const nodes: RuntimeNode[] = [];
  const computedCache = new Map<LiteNode, ComputedStyle>();
  const depthOf = (n: LiteNode) => {
    let d = 0;
    let c: LiteNode | null = n.parent;
    while (c) {
      d++;
      c = c.parent;
    }
    return d;
  };

  const compute = (n: LiteNode): ComputedStyle => {
    const cached = computedCache.get(n);
    if (cached) return cached;
    const parentStyle = n.parent && n.parent.tag !== "#root" ? compute(n.parent) : {};
    const vars = collectVars(n, varsByNode, rootVars);
    const map = winners.get(n);
    const style: ComputedStyle = {};
    const props = new Set<string>([...AUDITED_PROPERTIES, ...(map ? [...map.keys()] : [])]);
    for (const prop of props) {
      const w = map?.get(prop);
      if (w) style[prop] = resolveVars(w.value, vars).trim();
      else if (INHERITED.has(prop) && parentStyle[prop] !== undefined) style[prop] = parentStyle[prop]!;
      else if (INITIAL[prop] !== undefined) style[prop] = INITIAL[prop];
    }
    computedCache.set(n, style);
    return style;
  };

  const rootFilter = opts.rootSelector ? opts.rootSelector.toLowerCase() : null;
  for (const n of all) {
    if (nodes.length >= limit) {
      warnings.push(`node_limit_reached:${limit}`);
      break;
    }
    if (n.tag === "style" || n.tag === "script" || n.tag === "meta" || n.tag === "link" || n.tag === "head") continue;
    if (rootFilter && !(n.tag === rootFilter || n.classes.includes(rootFilter.replace(/^\./, "")))) {
      // filtro fraco: mantém todos os descendentes, apenas documenta
    }
    const style = compute(n);
    const vars = collectVars(n, varsByNode, rootVars);
    nodes.push({
      index: n.index,
      tag: n.tag,
      id: n.id,
      classes: n.classes,
      kind: n.attrs["data-kind"] ?? null,
      purpose: n.attrs["data-purpose"] ?? null,
      variant: n.attrs["data-variant"] ?? null,
      conversionRole: n.attrs["data-conversion-role"] ?? null,
      depth: depthOf(n),
      style,
      vars,
    });
  }

  return { source: "dom-lite", nodes, cssText, fontFaces, linkedFonts, warnings };
}

/** Captura no navegador real (preview controlado / Playwright). Não vai para o visitante. */
export function captureBrowserSnapshot(root: Element, win: Window): RuntimeSnapshot {
  const nodes: RuntimeNode[] = [];
  const els = [root, ...Array.from(root.querySelectorAll("*"))] as Element[];
  els.forEach((el, i) => {
    const cs = win.getComputedStyle(el);
    const style: ComputedStyle = {};
    for (const p of AUDITED_PROPERTIES) style[p] = cs.getPropertyValue(p).trim();
    let depth = 0;
    let cur: Element | null = el.parentElement;
    while (cur) {
      depth++;
      cur = cur.parentElement;
    }
    nodes.push({
      index: i,
      tag: el.tagName.toLowerCase(),
      id: el.id,
      classes: Array.from(el.classList),
      kind: el.getAttribute("data-kind"),
      purpose: el.getAttribute("data-purpose"),
      variant: el.getAttribute("data-variant"),
      conversionRole: el.getAttribute("data-conversion-role"),
      depth,
      style,
      vars: {},
    });
  });
  return { source: "browser", nodes, cssText: "", fontFaces: [], linkedFonts: [], warnings: [] };
}

/* ── utilidades de medição ─────────────────────────────────────────── */

export function firstPx(value: string | undefined): number {
  if (!value) return NaN;
  const clamp = value.match(/clamp\(\s*([\d.]+)px/i);
  if (clamp) return Number(clamp[1]);
  const m = value.match(/(-?[\d.]+)\s*px/);
  if (m) return Number(m[1]);
  const rem = value.match(/(-?[\d.]+)\s*rem/);
  if (rem) return Number(rem[1]) * 16;
  const n = Number(value);
  return Number.isFinite(n) ? n : NaN;
}

export function isNone(value: string | undefined): boolean {
  return !value || value === "none" || value === "0" || value === "0px" || value === "normal";
}

export function hasShadow(value: string | undefined): boolean {
  return !!value && value !== "none" && !/^0(px)?\s+0(px)?\s+0/.test(value.trim());
}

export function hasAnimation(style: ComputedStyle): boolean {
  const a = style["animation"] ?? "";
  const t = style["transition"] ?? "";
  const animated = a && a !== "none" && !/\bnone\b/.test(a);
  const transitioned = !!t && t !== "none" && !/\b0s\b/.test(t) && !/\bnone\b/.test(t);
  return Boolean(animated || transitioned);
}

export function fontStack(value: string | undefined): { requested: string; resolved: string; fallback: string[] } {
  const parts = (value ?? "")
    .split(",")
    .map((p) => p.trim().replace(/^['"]|['"]$/g, ""))
    .filter(Boolean);
  return { requested: parts[0] ?? "", resolved: parts[0] ?? "", fallback: parts.slice(1) };
}
