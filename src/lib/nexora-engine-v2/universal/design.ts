/**
 * Per-project visual direction of the universal compiler (pure, deterministic).
 * Written intent wins, the project's structure narrows the valid options and a seed of the
 * project's own names picks among them — never a niche preset, never a random value.
 */
import { z } from "zod";
import type { UniversalIR } from "../ir/schema";
import { hash } from "../visual-dna";

const AXES = {
  shell: ["topbar", "sidebar", "tabbar", "editorial"],
  hero: ["split", "center", "band", "editorial"],
  cards: ["outline", "elevated", "tinted", "glass"],
  density: ["compact", "comfortable", "airy"],
  catalog: ["grid", "list", "showcase", "bento"],
  buttons: ["solid", "pill", "outline"],
  layout: ["flow", "grid", "split"],
} as const;
export const designSchema = z.object({
  shell: z.enum(AXES.shell), hero: z.enum(AXES.hero), cards: z.enum(AXES.cards), density: z.enum(AXES.density),
  catalog: z.enum(AXES.catalog), buttons: z.enum(AXES.buttons), layout: z.enum(AXES.layout),
}).strict();
export type UniversalDesign = z.infer<typeof designSchema>;
export const designInputSchema = designSchema.partial().strict();
export type UniversalDesignInput = z.input<typeof designInputSchema>;
type Axis = keyof UniversalDesign;

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Explicit owner wording → one value per axis. Only words about look and navigation are read. */
const WRITTEN: { [K in Axis]: ReadonlyArray<readonly [RegExp, UniversalDesign[K]]> } = {
  shell: [[/\b(menu|barra|navegacao) lateral|sidebar\b/, "sidebar"], [/\b(barra|menu|abas|navegacao) inferior(es)?|bottom ?bar|tab ?bar\b/, "tabbar"], [/\b(menu|barra|navegacao) (no topo|superior)|navbar\b/, "topbar"], [/\beditorial|revista\b/, "editorial"]],
  hero: [[/\b(capa|topo|banner) (em )?(faixa|colorid[oa])|faixa de destaque\b/, "band"], [/\b(capa|topo) (dividid[oa]|em duas colunas)\b/, "split"], [/\b(capa|topo|titulo) centralizad[oa]\b/, "center"], [/\beditorial|revista|tipografi[ac]\b/, "editorial"]],
  cards: [[/\bvidro|glass|translucid[oa]\b/, "glass"], [/\bminimalista|clean|linhas finas|contorno\b/, "outline"], [/\bsombras?|elevad[oa]|profundidade\b/, "elevated"], [/\bsuave|pastel|acolhedor|colorid[oa]\b/, "tinted"]],
  density: [[/\bcompact[oa]|dens[oa]|planilha\b/, "compact"], [/\bespacos[oa]|arejad[oa]|respiro|luxo|premium|sofisticad[oa]|elegante\b/, "airy"]],
  catalog: [[/\bcarrossel|vitrine deslizante\b/, "showcase"], [/\bmosaico|bento\b/, "bento"], [/\b(produtos|itens|cardapio) em lista\b/, "list"], [/\b(produtos|itens) em (grade|grid)\b/, "grid"]],
  buttons: [[/\bbot(ao|oes) (arredondad|em pilula)|pilulas?\b/, "pill"], [/\bbot(ao|oes) (vazad|com contorno|outline)\b/, "outline"], [/\bbot(ao|oes) (cheio|solid)\w*\b/, "solid"]],
  layout: [[/\b(blocos|secoes) lado a lado\b/, "split"], [/\b(blocos|secoes) em (grade|grid)\b/, "grid"], [/\b(blocos|secoes) (empilhad|em coluna)\w*\b/, "flow"]],
};

/** Options that make sense for this project's structure; the seed chooses inside them. */
function allowed(ir: UniversalIR): { [K in Axis]: ReadonlyArray<UniversalDesign[K]> } {
  const kind = ir.meta.primaryKind;
  const management = kind === "saas" || ir.screens.filter((s) => s.blocks.includes("records")).length >= 2;
  const fewScreens = ir.screens.length >= 2 && ir.screens.length <= 5;
  const shell: ReadonlyArray<UniversalDesign["shell"]> = management ? ["sidebar", "topbar"]
    : kind === "website" ? ["topbar", "editorial"]
    : fewScreens ? ["tabbar", "topbar"] : ["topbar"];
  return {
    shell,
    hero: kind === "website" ? AXES.hero : kind === "saas" ? ["split", "center"] : kind === "application" ? ["center", "band"] : ["split", "band", "center"],
    cards: ir.visual.editorial ? ["outline", "tinted"] : ir.visual.glass ? AXES.cards : ["outline", "elevated", "tinted"],
    density: management ? ["compact", "comfortable"] : kind === "website" ? ["comfortable", "airy"] : AXES.density,
    catalog: ir.facts.itemsCount > 0 && ir.facts.itemsCount <= 3 ? ["showcase", "list"] : AXES.catalog,
    buttons: AXES.buttons,
    layout: AXES.layout,
  };
}

/** Same project → same direction; different names, modules or wording → a different silhouette. */
export function universalDesign(ir: UniversalIR, prompt = "", override: UniversalDesignInput = {}): UniversalDesign {
  const text = plain(prompt);
  const base = [ir.meta.brand, ir.meta.intentLane, ir.meta.sourceLength, ...ir.modules.map((m) => m.label), ...ir.entities.map((e) => e.slug), ...ir.screens.map((s) => s.label), text].join("|");
  const options = allowed(ir);
  const choose = <K extends Axis>(axis: K): UniversalDesign[K] => {
    const forced = override[axis];
    if (forced !== undefined) return forced as UniversalDesign[K];
    const written = WRITTEN[axis].find(([re]) => re.test(text));
    if (written) return written[1];
    const list = options[axis];
    return (list[hash(`${base}#${axis}`) % list.length] ?? list[0]) as UniversalDesign[K];
  };
  const picked = choose("shell");
  // A bottom bar cannot hold more than five destinations and a side menu needs something to navigate to.
  const shell = (picked === "tabbar" && ir.screens.length > 5) || (picked !== "topbar" && picked !== "editorial" && ir.screens.length < 2) ? "topbar" : picked;
  return { shell, hero: choose("hero"), cards: choose("cards"), density: choose("density"), catalog: choose("catalog"), buttons: choose("buttons"), layout: choose("layout") };
}
export const designSignature = (d: UniversalDesign): string => [d.shell, d.hero, d.cards, d.density, d.catalog, d.buttons, d.layout].join("-");
