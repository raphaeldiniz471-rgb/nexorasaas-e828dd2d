/**
 * NEXORA — LAYOUT CANÔNICO.
 *
 * Fonte única de container, ritmo, split e alternância. A orientação de cada
 * seção split é derivada de um contador que só avança em seções split — a
 * posição global da seção nunca decide o lado da mídia. Sem `direction:rtl`,
 * sem `display:contents`: o parent estrutural controla o grid por áreas.
 */

export type SplitOrientation = "normal" | "reversed";
export const LAYOUT_STYLE_ID = "nexora-layout";

/** Orientação determinística: só seções split contam; overrides vencem. */
export function assignSplitOrientation(
  sections: Array<{ split: boolean; override?: SplitOrientation | null }>,
): Array<SplitOrientation | null> {
  let splitIndex = 0;
  return sections.map((s) => {
    if (!s.split) return null;
    const auto: SplitOrientation = splitIndex++ % 2 === 1 ? "reversed" : "normal";
    return s.override ?? auto;
  });
}

const MEDIA = ":is(figure,picture,.split-media,.hero-media,.nx-figure,img)";
const SPLIT_PARENT = `:is(.nx-wrap,.wrap,.nx-grid2,.hero-grid,[class*="container"])`;

/** CSS canônico — tokens + container + split. Sem !important. */
export const LAYOUT_CSS = `:root{--nx-site-container:min(1200px,calc(100vw - 3rem));--nx-site-padding-x:1.5rem;--nx-split-gap:clamp(2rem,3.5vw,3.5rem);--nx-section-padding:clamp(4rem,7vw,7rem);--nx-section-padding-hero:clamp(5rem,9vw,8.5rem);--nx-section-padding-compact:clamp(3rem,5vw,4.5rem);--nx-content-gap:clamp(1.25rem,2.4vw,2rem);--nx-element-gap:clamp(.75rem,1.4vw,1.125rem);--nx-reading-width:68ch;--nx-media-radius:var(--nx-radius,1rem)}
.nx-wrap{width:100%;max-width:var(--nx-site-container);margin-inline:auto;padding-inline:var(--nx-site-padding-x);box-sizing:border-box}
.nx-editorial>*{max-width:var(--nx-reading-width)}
.nx-split-normal,.nx-split-reversed{--nx-split-areas:"content media"}
.nx-split-reversed{--nx-split-areas:"media content"}
:is(.nx-split-normal,.nx-split-reversed) ${SPLIT_PARENT}:has(>${MEDIA}),:is(.nx-split-normal,.nx-split-reversed):has(>${MEDIA}){display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-areas:var(--nx-split-areas);gap:var(--nx-split-gap);align-items:center}
:is(.nx-split-normal,.nx-split-reversed) ${SPLIT_PARENT}:has(>${MEDIA})>*,:is(.nx-split-normal,.nx-split-reversed):has(>${MEDIA})>*{grid-area:content;min-width:0;direction:ltr}
:is(.nx-split-normal,.nx-split-reversed) ${SPLIT_PARENT}:has(>${MEDIA})>${MEDIA},:is(.nx-split-normal,.nx-split-reversed):has(>${MEDIA})>${MEDIA}{grid-area:media;width:100%;max-width:100%;margin:0;justify-self:stretch}
:is(.nx-split-normal,.nx-split-reversed) ${MEDIA} img,:is(.nx-split-normal,.nx-split-reversed) ${SPLIT_PARENT}>img{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:cover;border-radius:var(--nx-media-radius)}
@media(max-width:860px){:is(.nx-split-normal,.nx-split-reversed){--nx-split-areas:"content" "media"}:is(.nx-split-normal,.nx-split-reversed) ${SPLIT_PARENT}:has(>${MEDIA}),:is(.nx-split-normal,.nx-split-reversed):has(>${MEDIA}){grid-template-columns:minmax(0,1fr);gap:var(--nx-content-gap)}}
@media(max-width:640px){:root{--nx-site-container:100%;--nx-site-padding-x:1.125rem}:is(.nx-split-normal,.nx-split-reversed) ${MEDIA} img{aspect-ratio:16/10}}`;

const SPLIT_CLASS_RE = /\s*\bnx-split-(?:normal|reversed)\b|\s*\bnx-flip\b/g;

/** Marca cada <section> split com a orientação canônica (idempotente). */
export function applySplitOrientation(
  html: string,
  isSplit: (section: string, index: number) => boolean,
): string {
  const sections = [...html.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/gi)].map((m) => m[0]);
  const flags = sections.map((s, i) => {
    const declared = s.match(/data-nx-media-side=["'](left|right)["']/i)?.[1];
    return {
      split: isSplit(s, i),
      override: declared ? ((declared === "left" ? "reversed" : "normal") as SplitOrientation) : null,
    };
  });
  const orient = assignSplitOrientation(flags);
  let i = -1;
  return html.replace(/<section\b[^>]*>[\s\S]*?<\/section>/gi, (section) => {
    i += 1;
    const o = orient[i];
    return section.replace(/<section\b([^>]*)>/i, (_open, attrs: string) => {
      let a = attrs.replace(/\sdata-nx-split=["'][^"']*["']/gi, "");
      a = a.replace(/class=(["'])([^"']*)\1/i, (_m, q: string, cls: string) => {
        const c = cls.replace(SPLIT_CLASS_RE, "").trim();
        return `class=${q}${o ? `${c} nx-split-${o}`.trim() : c}${q}`;
      });
      if (o && !/class=/i.test(a)) a += ` class="nx-split-${o}"`;
      return `<section${a}${o ? ` data-nx-split="${o}"` : ""}>`;
    });
  });
}

export type LayoutAudit = { ok: boolean; issues: string[] };

/** QA estrutural do layout gerado. */
export function auditLayoutHtml(html: string): LayoutAudit {
  const issues: string[] = [];
  const css = (html.match(/<style\b[\s\S]*?<\/style>/gi) ?? []).join("\n");
  if (/direction\s*:\s*rtl/i.test(css)) issues.push("inversão por direction:rtl");
  if (/display\s*:\s*contents/i.test(css)) issues.push("display:contents estrutural");
  if (/\b[2-9](?:\.\d+)?fr\)?\s+minmax\([^)]*\.\d+fr|\b[2-9]\.\d+fr\b/.test(css)) issues.push("proporção de colunas extrema");
  if (!css.includes("--nx-site-container")) issues.push("container canônico ausente");
  const splits = [...html.matchAll(/data-nx-split=["'](normal|reversed)["']/gi)].map((m) => m[1]);
  const declared = /data-nx-media-side=/i.test(html);
  if (!declared && splits.some((s, i) => s !== (i % 2 ? "reversed" : "normal"))) issues.push("alternância split incorreta");
  return { ok: issues.length === 0, issues };
}
