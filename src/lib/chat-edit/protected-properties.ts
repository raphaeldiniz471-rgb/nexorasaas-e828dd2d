/**
 * NEXORA V7 — PROPRIEDADES VISUAIS PROTEGIDAS.
 *
 * O Chat Edit não pode mais "empurrar" CSS arbitrário (`!important`) para
 * alterar identidade visual. Propriedades de identidade só mudam através do
 * CanonicalVisualPlan → ProjectDesignTokens → CSS de projeto.
 *
 * Patches CSS continuam existindo APENAS para: conteúdo, sanitização,
 * acessibilidade, compatibilidade e estados temporários do editor.
 */
import type { VisualDimension } from "./edit-intent";

/** Propriedade protegida → dimensão de token responsável por ela. */
export const PROTECTED_CSS_PROPERTIES: Record<string, VisualDimension> = {
  "font-family": "typography",
  "font-size": "typeScale",
  "font-weight": "typography",
  "font-style": "typography",
  "letter-spacing": "typography",
  "line-height": "typography",
  "text-transform": "typography",
  padding: "spacing",
  "padding-top": "spacing",
  "padding-bottom": "spacing",
  "padding-left": "spacing",
  "padding-right": "spacing",
  margin: "spacing",
  "margin-top": "spacing",
  "margin-bottom": "spacing",
  gap: "spacing",
  "row-gap": "spacing",
  "column-gap": "spacing",
  "border-radius": "radius",
  "text-align": "alignment",
  width: "container",
  "max-width": "container",
  "grid-template-columns": "composition",
  "grid-template-areas": "composition",
  "flex-direction": "composition",
  animation: "motion",
  "animation-name": "motion",
  transition: "motion",
  transform: "motion",
  "box-shadow": "shadow",
  "text-shadow": "shadow",
  "aspect-ratio": "imagery",
  "object-fit": "imagery",
};

/** Propriedades sempre liberadas (conteúdo / a11y / compatibilidade). */
export const ALLOWED_CSS_PROPERTIES = new Set<string>([
  "color",
  "background",
  "background-color",
  "background-image",
  "border-color",
  "opacity",
  "visibility",
  "display",
  "overflow",
  "overflow-x",
  "overflow-y",
  "cursor",
  "outline",
  "outline-offset",
  "text-decoration",
  "white-space",
  "word-break",
  "overflow-wrap",
  "pointer-events",
  "user-select",
  "scroll-behavior",
  "list-style",
]);

export type CssDeclaration = { property: string; value: string; important: boolean };
export type CssRule = { selector: string; declarations: CssDeclaration[] };

/** Parser CSS mínimo, worker-safe (sem DOM). */
export function parseCssRules(css: string): CssRule[] {
  const rules: CssRule[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css)) !== null) {
    const selector = m[1]!.trim();
    const declarations: CssDeclaration[] = [];
    for (const raw of m[2]!.split(";")) {
      const idx = raw.indexOf(":");
      if (idx < 1) continue;
      const property = raw.slice(0, idx).trim().toLowerCase();
      let value = raw.slice(idx + 1).trim();
      const important = /!\s*important/i.test(value);
      value = value.replace(/!\s*important/i, "").trim();
      if (!property || !value) continue;
      declarations.push({ property, value, important });
    }
    if (selector && declarations.length) rules.push({ selector, declarations });
  }
  return rules;
}

export function serializeCssRules(rules: CssRule[]): string {
  return rules
    .map((r) => `${r.selector}{${r.declarations.map((d) => `${d.property}:${d.value}`).join(";")}}`)
    .join("\n");
}

export type CssSanitizeResult = {
  /** CSS permitido (sempre sem `!important`). */
  css: string;
  /** propriedades removidas por serem identidade visual. */
  blocked: Array<{ property: string; dimension: VisualDimension; selector: string }>;
  /** `!important` removidos de declarações permitidas. */
  strippedImportant: number;
};

/**
 * Remove do patch CSS toda propriedade de identidade visual e todo
 * `!important`. Projetos legacy podem manter o patch original (a autoridade
 * do plano só existe para projetos modernos).
 */
export function sanitizeCssPatch(css: string): CssSanitizeResult {
  const rules = parseCssRules(css);
  const blocked: CssSanitizeResult["blocked"] = [];
  let strippedImportant = 0;
  const kept: CssRule[] = [];

  for (const rule of rules) {
    const declarations: CssDeclaration[] = [];
    for (const d of rule.declarations) {
      const dimension = PROTECTED_CSS_PROPERTIES[d.property];
      if (dimension) {
        blocked.push({ property: d.property, dimension, selector: rule.selector });
        continue;
      }
      if (d.important) strippedImportant += 1;
      if (!ALLOWED_CSS_PROPERTIES.has(d.property)) {
        // Desconhecida: tratada como não-identidade, mas sem `!important`.
        declarations.push({ ...d, important: false });
        continue;
      }
      declarations.push({ ...d, important: false });
    }
    if (declarations.length) kept.push({ selector: rule.selector, declarations });
  }

  return { css: serializeCssRules(kept), blocked, strippedImportant };
}

/** Dimensões de identidade tocadas por um patch CSS. */
export function protectedDimensionsIn(css: string): VisualDimension[] {
  const out = new Set<VisualDimension>();
  for (const rule of parseCssRules(css)) {
    for (const d of rule.declarations) {
      const dim = PROTECTED_CSS_PROPERTIES[d.property];
      if (dim) out.add(dim);
    }
  }
  return [...out];
}
