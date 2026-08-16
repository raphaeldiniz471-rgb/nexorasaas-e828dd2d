/**
 * NEXORA V3.0 — SECTION LAYOUT & VISUAL RHYTHM ENGINE
 *
 * Recebe os blocos já decididos pela arquitetura (V2.2, intocada) e atribui a
 * cada bloco uma FORMA visual contextual: editorial, split, lista, timeline,
 * showcase, tabela, grid, tipografia-led, imagem-led, assimétrico ou card.
 *
 * Objetivo: eliminar "sequência infinita de cards", spacing mecânico e
 * repetição de composição — de forma determinística e contextual (nunca RNG).
 */
import type { DesignDirective } from "./design-directive.server";

export type SectionLayout =
  | "editorial" | "split" | "list" | "timeline" | "grid" | "showcase"
  | "table" | "typography-led" | "image-led" | "asymmetric" | "cards" | "statement";

export type SectionVisual = {
  layout: SectionLayout;
  align: "left" | "center" | "split";
  media: "none" | "supporting" | "dominant";
  tone: "base" | "surface" | "inverted" | "accent";
  spacingY: number;
  columns: number;
  reason: string;
};

const CARD_NATURAL = new Set([
  "features", "capabilities", "services", "pricing", "plans", "categories",
  "featured-products", "products", "integrations", "business-areas", "team",
]);

const EDITORIAL_NATURAL = new Set([
  "about", "identity", "company-context", "brand-positioning", "editorial-intro",
  "institutional-content", "context", "expertise", "process", "workflow", "atmosphere",
  "creative-identity", "editorial-identity", "manifesto", "story", "leadership",
]);

const MEDIA_NATURAL = new Set([
  "gallery", "portfolio", "selected-work", "menu-highlights", "visual-identity",
  "featured-content", "product-showcase", "experience", "visual-statement",
  "immersive-opening", "signature-offerings",
]);

const LIST_NATURAL = new Set(["faq", "menu", "catalog", "latest-content", "blog", "authors-topics", "offers"]);
const DATA_NATURAL = new Set(["data", "overview", "status", "table", "kpis", "comparison"]);

function baseLayoutFor(kind: string, d: DesignDirective): SectionLayout {
  const k = kind.toLowerCase();
  if (k === "hero") return d.emphasis.value === "visual" ? "image-led" : "statement";
  if (k.includes("opening") || k.includes("intro") || k === "content-first") return "editorial";
  if (MEDIA_NATURAL.has(k)) return d.imagery.value === "none" ? "editorial" : "showcase";
  if (DATA_NATURAL.has(k)) return "table";
  if (LIST_NATURAL.has(k)) return "list";
  if (EDITORIAL_NATURAL.has(k)) return "editorial";
  if (k === "testimonials" || k === "proof" || k === "trust") return "asymmetric";
  if (k === "cta" || k === "contact" || k === "location-reservation" || k === "purchase-path") return "split";
  if (CARD_NATURAL.has(k)) return "grid";
  return "editorial";
}

function applyCardPolicy(layout: SectionLayout, d: DesignDirective, cardsUsed: number): SectionLayout {
  if (layout !== "grid" && layout !== "cards") return layout;
  if (d.cards.value === "avoid") return d.emphasis.value === "visual" ? "showcase" : "list";
  if (d.cards.value === "sparing" && cardsUsed >= 1) return cardsUsed % 2 === 1 ? "list" : "split";
  if (d.cards.value === "structural" && cardsUsed >= 3) return "list";
  return layout;
}

/** Impede duas seções consecutivas com a mesma forma (ritmo visual real). */
function breakRepetition(layout: SectionLayout, prev: SectionLayout | null, d: DesignDirective): SectionLayout {
  if (layout !== prev) return layout;
  const alternatives: Record<SectionLayout, SectionLayout> = {
    grid: "list", cards: "list", list: "split", split: "editorial", editorial: "split",
    showcase: "asymmetric", asymmetric: "editorial", timeline: "list", table: "list",
    "typography-led": "editorial", "image-led": "showcase", statement: "editorial",
  };
  const alt = alternatives[layout];
  return d.cards.value === "avoid" && (alt === "grid" || alt === "cards") ? "list" : alt;
}

export function planSectionVisuals(kinds: string[], d: DesignDirective): SectionVisual[] {
  const out: SectionVisual[] = [];
  let cardsUsed = 0;
  let prev: SectionLayout | null = null;
  let mediaUsed = 0;

  kinds.forEach((kind, idx) => {
    let layout = baseLayoutFor(kind, d);
    layout = applyCardPolicy(layout, d, cardsUsed);
    layout = breakRepetition(layout, prev, d);
    if (layout === "grid" || layout === "cards") cardsUsed++;

    const wantsMedia = layout === "image-led" || layout === "showcase";
    let media: SectionVisual["media"] = "none";
    if (d.imagery.value !== "none") {
      if (wantsMedia) media = "dominant";
      else if (d.imagery.value === "led" && idx % 3 === 1) media = "supporting";
      else if (layout === "split" && mediaUsed < 3) media = "supporting";
    }
    if (media !== "none") mediaUsed++;

    // Ritmo: alterna tom de fundo sem mecanicidade (nunca 1-sim-1-não puro).
    const tone: SectionVisual["tone"] =
      idx === 0 ? (d.emphasis.value === "visual" ? "inverted" : "base")
        : kind === "cta" ? "accent"
          : idx % 3 === 2 ? "surface" : "base";

    const align: SectionVisual["align"] =
      layout === "statement" ? (d.emphasis.value === "typographic" ? "left" : "center")
        : layout === "split" || layout === "asymmetric" ? "split" : "left";

    // Snap para o grid base (múltiplos de 8) — evita espaçamentos arbitrários.
    const rawY = d.spacing.sectionY * (layout === "statement" || layout === "image-led" ? 1.25 : layout === "table" || layout === "list" ? 0.85 : 1);
    const spacingY = Math.max(56, Math.round(rawY / 8) * 8);

    const columns = layout === "grid" ? (d.density.value === "compact" ? 4 : 3)
      : layout === "showcase" ? 2
        : layout === "list" ? 1
          : layout === "table" ? 1 : layout === "asymmetric" ? 2 : 1;

    out.push({
      layout, align, media, tone, spacingY, columns,
      reason: `${kind} → ${layout} (cards=${d.cards.value}, ênfase=${d.emphasis.value}, imagem=${d.imagery.value})`,
    });
    prev = layout;
  });

  // Âncora de hierarquia: toda página precisa de um elemento dominante.
  const hasDominant = out.some((v) => v.layout === "statement" || v.layout === "image-led" || v.tone === "inverted");
  if (!hasDominant && out.length) {
    const anchor = out[0];
    anchor.tone = d.emphasis.value === "visual" ? "inverted" : anchor.tone;
    if (anchor.tone !== "inverted") {
      anchor.layout = "statement";
      anchor.align = d.emphasis.value === "typographic" ? "left" : "center";
    }
    anchor.spacingY = Math.round((anchor.spacingY * 1.25) / 8) * 8;
    anchor.reason += " | âncora de hierarquia";
  }

  // Espaçamento não-mecânico: respiro extra antes da seção final.
  if (out.length > 3) {
    const last = out[out.length - 1];
    last.spacingY = Math.round((last.spacingY * 1.15) / 8) * 8;
  }

  return out;
}

/** Métricas de ritmo/diversidade usadas pelo Design Quality Audit. */
export function rhythmMetrics(visuals: SectionVisual[]) {
  const layouts = visuals.map((v) => v.layout);
  const unique = new Set(layouts).size;
  const cardShare = layouts.filter((l) => l === "grid" || l === "cards").length / Math.max(1, layouts.length);
  let consecutiveRepeats = 0;
  for (let i = 1; i < layouts.length; i++) if (layouts[i] === layouts[i - 1]) consecutiveRepeats++;
  const mediaShare = visuals.filter((v) => v.media !== "none").length / Math.max(1, visuals.length);
  const toneChanges = visuals.filter((v, i) => i > 0 && v.tone !== visuals[i - 1].tone).length;
  return { unique, layouts, cardShare, consecutiveRepeats, mediaShare, toneChanges };
}
