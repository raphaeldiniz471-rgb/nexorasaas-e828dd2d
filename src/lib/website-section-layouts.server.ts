/**
 * NEXORA — SECTION LAYOUT DIRECTOR
 *
 * O mesmo papel narrativo (serviços, diferenciais, processo, planos, equipe)
 * pode nascer com GEOMETRIAS diferentes. A escolha é DETERMINÍSTICA (seed do
 * projeto + papel + posição), nunca aleatória, e obedece ao ritmo da página:
 * duas seções seguidas nunca usam a mesma família de layout.
 *
 * Nada aqui inventa conteúdo: só decide COMO o conteúdo existente é organizado.
 */

export type LayoutName =
  | "cards"
  | "list"
  | "steps"
  | "bento"
  | "rows"
  | "ribbon";

export type LayoutFamily = "grid" | "list" | "steps" | "bento" | "editorial";

export const LAYOUT_FAMILY: Record<LayoutName, LayoutFamily> = {
  cards: "grid",
  bento: "bento",
  list: "list",
  ribbon: "list",
  steps: "steps",
  rows: "editorial",
};

/** Candidatos por papel — cada papel tem geometrias plausíveis, não uma só. */
const CANDIDATES: Record<string, LayoutName[]> = {
  services: ["cards", "list", "rows", "bento"],
  benefits: ["bento", "cards", "ribbon", "list"],
  process: ["steps", "rows", "cards"],
  pricing: ["cards", "list", "bento"],
  team: ["cards", "bento", "list"],
  location: ["ribbon", "cards", "list"],
  contact: ["ribbon", "cards", "list"],
  proof: ["ribbon", "cards"],
};

const DEFAULT_CANDIDATES: LayoutName[] = ["cards", "list", "bento"];

export function layoutSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Estado de ritmo vertical da página (uma instância por página gerada). */
export class LayoutRhythm {
  private lastFamily: LayoutFamily | null = null;
  private used = new Set<LayoutName>();

  constructor(private readonly seed: string) {}

  pick(kind: string, position: number): LayoutName {
    const pool = CANDIDATES[kind] ?? DEFAULT_CANDIDATES;
    const base = layoutSeed(`${this.seed}|${kind}`) + position * 7;
    const ordered = pool.map((_, i) => pool[(base + i) % pool.length] as LayoutName);
    const fresh = ordered.find((l) => LAYOUT_FAMILY[l] !== this.lastFamily && !this.used.has(l));
    const different = ordered.find((l) => LAYOUT_FAMILY[l] !== this.lastFamily);
    const chosen = fresh ?? different ?? (ordered[0] as LayoutName);
    this.lastFamily = LAYOUT_FAMILY[chosen];
    this.used.add(chosen);
    return chosen;
  }

  /** Registra uma família usada por seções que não passam pelo `pick`. */
  note(family: LayoutFamily) {
    this.lastFamily = family;
  }
}

export type LayoutItem = {
  h: string;
  p: string;
  price?: string;
  cta?: string;
  href?: string;
  media?: string;
};

function esc(v: string) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function link(c: LayoutItem, cls: string) {
  return c.cta ? `<a class="${cls}" href="${esc(c.href || "#contato")}">${esc(c.cta)}</a>` : "";
}

/** Linhas de largura total: nome à esquerda, preço à direita (ótimo no celular). */
export function listLayoutHtml(items: LayoutItem[]) {
  return `<div class="nx-list" data-count="${items.length}">${items
    .map(
      (c) =>
        `<article class="nx-row"><div class="nx-row-top"><h3>${esc(c.h)}</h3>${
          c.price ? `<span class="nx-price">${esc(c.price)}</span>` : ""
        }</div><p>${esc(c.p)}</p>${link(c, "nx-row-cta")}</article>`,
    )
    .join("")}</div>`;
}

/** Faixa horizontal compacta — bom para canais, provas e destaques curtos. */
export function ribbonLayoutHtml(items: LayoutItem[]) {
  return `<div class="nx-ribbon" data-count="${items.length}">${items
    .map(
      (c) =>
        `<article class="nx-ribbon-item"><h3>${esc(c.h)}</h3><p>${esc(c.p)}</p>${link(c, "nx-row-cta")}</article>`,
    )
    .join("")}</div>`;
}

/** Etapas numeradas com trilha vertical. */
export function stepsLayoutHtml(items: LayoutItem[]) {
  return `<ol class="nx-steps" data-count="${items.length}">${items
    .map(
      (c, i) =>
        `<li class="nx-step"><span class="nx-step-n">${String(i + 1).padStart(2, "0")}</span><div><h3>${esc(
          c.h.replace(/^\s*\d+[.)-]\s*/, ""),
        )}</h3><p>${esc(c.p)}</p></div></li>`,
    )
    .join("")}</ol>`;
}

/** Bento: o primeiro bloco ocupa mais espaço, criando hierarquia real. */
export function bentoLayoutHtml(items: LayoutItem[]) {
  return `<div class="nx-bento" data-count="${items.length}">${items
    .map(
      (c, i) =>
        `<article class="nx-bento-item${i === 0 ? " nx-bento-lead" : ""}"><h3>${esc(c.h)}</h3>${
          c.price ? `<p class="nx-price">${esc(c.price)}</p>` : ""
        }<p>${esc(c.p)}</p>${link(c, "nx-card-cta")}</article>`,
    )
    .join("")}</div>`;
}

/** Linhas editoriais alternadas: texto largo com marcador lateral. */
export function rowsLayoutHtml(items: LayoutItem[]) {
  return `<div class="nx-erows" data-count="${items.length}">${items
    .map(
      (c, i) =>
        `<article class="nx-erow${i % 2 === 1 ? " nx-erow-alt" : ""}"><div class="nx-erow-h"><h3>${esc(
          c.h,
        )}</h3>${c.price ? `<span class="nx-price">${esc(c.price)}</span>` : ""}</div><p>${esc(c.p)}</p>${link(
          c,
          "nx-row-cta",
        )}</article>`,
    )
    .join("")}</div>`;
}

export function renderLayout(layout: LayoutName, items: LayoutItem[], cards: (i: LayoutItem[]) => string) {
  switch (layout) {
    case "list":
      return listLayoutHtml(items);
    case "ribbon":
      return ribbonLayoutHtml(items);
    case "steps":
      return stepsLayoutHtml(items);
    case "bento":
      return bentoLayoutHtml(items);
    case "rows":
      return rowsLayoutHtml(items);
    default:
      return cards(items);
  }
}

/** CSS das geometrias adicionais (mobile-first, sem estouro de tela). */
export const SECTION_LAYOUT_CSS = `
.nx-list{display:flex;flex-direction:column;margin-top:32px;border-top:var(--nx-border-width) solid var(--line)}
.nx-row{padding:22px 0;border-bottom:var(--nx-border-width) solid var(--line)}
.nx-row-top{display:flex;align-items:baseline;justify-content:space-between;gap:16px}
.nx-row-top h3{font-family:var(--nx-display-font);font-size:19px;margin:0;font-weight:700;min-width:0;overflow-wrap:anywhere}
.nx-row-top .nx-price{margin:0;white-space:nowrap}
.nx-row p{color:var(--muted);margin:8px 0 0;font-size:15px;line-height:var(--nx-body-line-height);max-width:68ch}
.nx-row-cta{display:inline-flex;align-items:center;min-height:44px;margin-top:12px;font-weight:700;color:var(--accent)}
.nx-ribbon{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));gap:var(--nx-grid-gap);margin-top:32px}
.nx-ribbon-item{padding:20px 22px;border-left:3px solid var(--accent);background:var(--surface);border-radius:var(--nx-card-radius)}
.nx-ribbon-item h3{margin:0 0 8px;font-family:var(--nx-display-font);font-size:17px}
.nx-ribbon-item p{margin:0;color:var(--muted);font-size:15px;line-height:var(--nx-body-line-height)}
.nx-steps{list-style:none;margin:32px 0 0;padding:0;display:flex;flex-direction:column;gap:22px}
.nx-step{display:grid;grid-template-columns:auto minmax(0,1fr);gap:18px;align-items:start;padding-bottom:22px;border-bottom:var(--nx-border-width) solid var(--line)}
.nx-step:last-child{border-bottom:0;padding-bottom:0}
.nx-step-n{font-family:var(--nx-display-font);font-size:clamp(24px,3.4vw,40px);line-height:1;color:var(--accent);font-weight:var(--nx-display-weight)}
.nx-step h3{margin:0 0 6px;font-size:18px;font-family:var(--nx-display-font)}
.nx-step p{margin:0;color:var(--muted);font-size:15px;line-height:var(--nx-body-line-height);max-width:68ch}
.nx-bento{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:var(--nx-grid-gap);margin-top:32px}
.nx-bento-item{grid-column:span 3;padding:26px;background:var(--surface);border-radius:var(--nx-card-radius);border:var(--nx-border-width) solid var(--line)}
.nx-bento-lead{grid-column:span 6}
.nx-bento-item h3{margin:0 0 10px;font-family:var(--nx-display-font);font-size:19px}
.nx-bento-item p{margin:0;color:var(--muted);font-size:15px;line-height:var(--nx-body-line-height)}
.nx-erows{display:flex;flex-direction:column;gap:26px;margin-top:32px}
.nx-erow{padding-left:20px;border-left:2px solid var(--line)}
.nx-erow-alt{border-left-color:var(--accent)}
.nx-erow-h{display:flex;align-items:baseline;justify-content:space-between;gap:16px}
.nx-erow-h h3{margin:0;font-family:var(--nx-display-font);font-size:20px;min-width:0;overflow-wrap:anywhere}
.nx-erow p{margin:8px 0 0;color:var(--muted);font-size:15px;line-height:var(--nx-body-line-height);max-width:72ch}
@media(max-width:860px){.nx-bento-item,.nx-bento-lead{grid-column:span 6}.nx-step{gap:14px}}
`;
