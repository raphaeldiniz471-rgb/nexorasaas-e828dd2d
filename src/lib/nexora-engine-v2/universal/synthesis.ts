/** Free, bounded presentation graph. The model owns geometry, never scripts or data authority. */
import { z } from "zod";
import type { UniversalIR } from "../ir/schema";
import { escapeText as e } from "./content";
import type { BlockFamily } from "../capabilities/registry";
export const FREE_TAGS = ["div", "section", "article", "header", "aside", "footer", "h1", "h2", "h3", "h4", "p", "span", "strong", "small", "ul", "li", "a"] as const;
export const FREE_STYLES = ["display", "grid-template-columns", "grid-column", "gap", "padding", "margin", "align-items", "justify-content", "flex-direction", "flex-wrap", "font-size", "font-weight", "letter-spacing", "line-height", "text-align", "border", "border-radius", "background", "color", "box-shadow", "min-width", "max-width", "width", "min-height", "grid-row", "align-self", "justify-self", "row-gap", "column-gap", "text-transform", "opacity", "backdrop-filter", "border-top", "border-bottom", "border-left", "border-right", "aspect-ratio", "order"] as const;
/** Neutral glyphs: the model picks meaning, the engine only draws strokes. */
export const FREE_ICONS = ["currency", "people", "trend", "alert", "box", "calendar", "check", "clock", "target", "layers", "chart", "cart", "document", "pulse", "star", "tag"] as const;
export const FREE_KINDS = ["metric", "area", "line", "bars", "donut", "funnel", "activity", "search", "period", "export"] as const;
const key = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
const nullableKey = key.nullable();
const visualKey = z.string().regex(/^[a-z][a-z0-9_-]{0,63}$/);
const style = z.object({ property: z.enum(FREE_STYLES), value: z.string().min(1).max(240) }).strict();
export const querySchema = z.object({ entity: key, op: z.enum(["count", "sum"]), field: nullableKey, dateField: nullableKey, filter: z.object({ field: key, value: z.string().max(200) }).strict().nullable(), weight: z.union([z.literal(1), z.literal(-1)]) }).strict();
export const freeBindingSchema = z.object({ id: visualKey, kind: z.enum(FREE_KINDS), label: z.string().min(1).max(200), format: z.enum(["number", "money", "percent"]), queries: z.array(querySchema).max(6), denominator: querySchema.nullable(), group: nullableKey, icon: z.enum(FREE_ICONS).nullable().default(null) }).strict();
const families = ["presentation", "commerce", "booking", "records", "routine", "dashboard", "finance", "auth", "media"] as const;
const nodeSchema = z.object({ id: visualKey, tag: z.enum(FREE_TAGS), text: z.string().max(2000).nullable(), styles: z.array(style).max(24), mobile: z.array(style).max(24), children: z.array(visualKey).max(40), binding: visualKey.nullable(), block: z.enum(families).nullable(), target: key.nullable().default(null), slot: key.nullable().optional() }).strict();
/** Optional frame shared by the private screens of a SaaS; absent in every earlier saved composition. */
export const shellSchema = z.object({ root: visualKey, nodes: z.array(nodeSchema).min(1).max(80) }).strict();
export const synthesisSchema = z.object({ version: z.literal("nexora.synthesis.v1"), screens: z.array(z.object({ id: key, root: visualKey, nodes: z.array(nodeSchema).min(1).max(160) }).strict()).min(1).max(40), bindings: z.array(freeBindingSchema).max(60), warnings: z.array(z.string().max(400)).max(30), shell: shellSchema.optional() }).strict();
export type FreeBinding = z.infer<typeof freeBindingSchema>;
export type FreeQuery = z.infer<typeof querySchema>;
export type UniversalSynthesis = z.infer<typeof synthesisSchema>;

export function safeStyle(p: string, v: string): boolean {
  if (!/^[a-zA-Z0-9\s.,()%#:_+\/-]+$/.test(v) || /url|expression|javascript|!important|@|\\|\/\*|\/\//i.test(v)) return false;
  if (v.includes("var(") && /var\((?!--nu-)/.test(v)) return false;
  // Colours belong to the project's contrast-checked palette, not model-selected replacements.
  if ((["color", "background", "box-shadow"].includes(p) || p.startsWith("border")) && /#[a-f0-9]|rgba?\(|hsla?\(|oklch\(|\b(?:black|white|red|blue|green)\b/i.test(v)) return false;
  if (["width", "max-width", "min-width", "min-height"].includes(p) && !/^(?:auto|0|100%|min\([^)]*\)|clamp\([^)]*\)|\d{1,3}(?:\.\d+)?(?:px|rem|%))$/.test(v)) return false;
  return true;
}
/** Fail closed: references, mandatory native blocks, safe CSS, tree size/depth and public/private boundaries. */
export function validateSynthesis(raw: unknown, ir: UniversalIR, opts?: { slots?: readonly string[]; shell?: boolean }): { ok: true; synthesis: UniversalSynthesis } | { ok: false; issues: string[] } {
  let size = 0; try { size = JSON.stringify(raw).length; } catch { return { ok: false, issues: ["Síntese inválida."] }; }
  if (size > 250_000) return { ok: false, issues: ["Síntese excede 250 KB."] };
  const parsed = synthesisSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, issues: parsed.error.issues.map(i => `synthesis.${i.path.join(".")}: ${i.message}`) };
  const s = parsed.data, issues: string[] = [];
  const unique = (ids: string[], path: string) => { if (new Set(ids).size !== ids.length) issues.push(`${path}: identificadores repetidos.`); };
  unique(s.screens.map(x => x.id), "screens"); unique(s.bindings.map(x => x.id), "bindings");
  const checkQuery = (q: FreeQuery, format: string, path: string) => {
    const en = ir.entities.find(x => x.slug === q.entity), f = en?.fields.find(x => x.name === q.field);
    if (!en) { issues.push(`${path}: cadastro desconhecido.`); return; }
    if (q.op === "count" && q.field !== null) issues.push(`${path}: contagem não recebe campo.`);
    if (q.op === "sum" && (!f || !["money", "number"].includes(f.type))) issues.push(`${path}: soma exige campo numérico real.`);
    if (q.op === "sum" && f && (format === "money") !== (f.type === "money")) issues.push(`${path}: unidade incompatível.`);
    if (q.op === "count" && format === "money") issues.push(`${path}: contagem não é dinheiro.`);
    if (q.dateField && !en.fields.some(x => x.name === q.dateField && x.type === "date")) issues.push(`${path}: data inexistente.`);
    if (q.filter) { const ff = en.fields.find(x => x.name === q.filter?.field); if (!ff || !ff.options?.includes(q.filter.value)) issues.push(`${path}: filtro não é uma opção declarada.`); }
  };
  for (const b of s.bindings) {
    const control = ["search", "period", "export"].includes(b.kind);
    if (control && (b.queries.length || b.group || b.denominator)) issues.push(`${b.id}: controle não recebe consulta.`);
    if (!control && !b.queries.length) issues.push(`${b.id}: fonte de dados ausente.`);
    for (const q of b.queries) checkQuery(q, b.format === "percent" ? "number" : b.format, b.id);
    if (b.denominator) { checkQuery(b.denominator, "number", b.id); if (b.kind !== "metric" || b.format !== "percent" || b.queries.some(q => q.op !== "count") || b.denominator.op !== "count") issues.push(`${b.id}: percentual exige razão de contagens.`); }
    if (b.format === "percent" && !b.denominator) issues.push(`${b.id}: percentual sem denominador.`);
    if (["donut", "bars", "funnel"].includes(b.kind)) {
      const en = ir.entities.find(x => x.slug === b.queries[0]?.entity), f = en?.fields.find(x => x.name === b.group);
      if (b.queries.length !== 1 || !f?.options?.length) issues.push(`${b.id}: categorias exigem uma fonte e opções reais.`);
      if (b.kind === "funnel" && (b.queries[0]?.op !== "count" || !f || !/status|etapa|fase|andamento|situa[cç][aã]o/i.test(f.label))) issues.push(`${b.id}: funil exige etapas reais e contagens.`);
    } else if (b.group) issues.push(`${b.id}: agrupamento incompatível.`);
    if (["area", "line"].includes(b.kind) && b.queries.some(q => !q.dateField)) issues.push(`${b.id}: série temporal sem data.`);
  }
  // A frame is judged only by the host that knows its screens; anywhere else it is refused, never stored unchecked.
  if (s.shell && !opts?.shell) issues.push("Casca fora de um sistema.");
  const usedBindings = new Set<string>();
  for (const sc of s.screens) {
    const screen = ir.screens.find(x => x.id === sc.id);
    if (!screen) { issues.push(`${sc.id}: tela desconhecida.`); continue; }
    unique(sc.nodes.map(x => x.id), sc.id);
    const localBindings = new Set<string>();
    const map = new Map(sc.nodes.map(x => [x.id, x])), seen = new Set<string>(), blocks: BlockFamily[] = [], pending = [{ id: sc.root, depth: 0 }];
    let titles = 0;
    const placed = new Set<string>();
    while (pending.length) {
      const next = pending.pop()!;
      if (seen.has(next.id) || next.depth > 12) { issues.push(`${sc.id}: ciclo, peça repetida ou profundidade excedida.`); break; }
      seen.add(next.id); const n = map.get(next.id);
      if (!n) { issues.push(`${sc.id}: peça inexistente.`); continue; }
      if (n.tag === "h1") titles++;
      if ((n.tag === "a") !== !!n.target || (n.target && (!ir.screens.some(t => t.id === n.target) || n.binding || n.block))) issues.push(`${n.id}: navegação deve apontar para uma tela real.`);
      if (n.block) blocks.push(n.block);
      // Native section placed whole by the host document: empty, known and never twice.
      if (n.slot != null) { if (!opts?.slots?.includes(n.slot) || placed.has(n.slot) || n.children.length || n.text || n.binding || n.block || n.target) issues.push(`${n.id}: seção nativa deve ser conhecida, vazia e única.`); placed.add(n.slot); }
      if ((n.binding || n.block) && (n.children.length || n.text || (n.binding && n.block))) issues.push(`${n.id}: encaixe deve ser vazio e único.`);
      if (n.binding) {
        if (localBindings.has(n.binding)) issues.push(`${n.id}: vínculo duplicado nesta tela.`);
        localBindings.add(n.binding);
        const b = s.bindings.find(x => x.id === n.binding); usedBindings.add(n.binding);
        if (!b) issues.push(`${n.id}: vínculo inexistente.`);
        else {
          if (!screen.blocks.includes("dashboard")) issues.push(`${n.id}: vínculo de painel em tela sem dashboard.`);
          if (screen.access === "public" && [...b.queries, ...(b.denominator ? [b.denominator] : [])].some(q => !ir.screens.some(t => t.access === "public" && t.entitySlug === q.entity))) issues.push(`${n.id}: fonte privada em tela pública.`);
        }
      }
      for (const st of [...n.styles, ...n.mobile]) if (!safeStyle(st.property, st.value)) issues.push(`${n.id}: CSS recusado (${st.property}).`);
      pending.push(...n.children.map(id => ({ id, depth: next.depth + 1 })));
    }
    if (seen.size !== sc.nodes.length) issues.push(`${sc.id}: peças desconectadas.`);
    if (titles !== 1) issues.push(`${sc.id}: exige um título principal.`);
    // Public copy may be composed from fresh nodes; no presentation template is mandatory.
    const expected = screen.blocks.filter(x => x !== "dashboard" && !(x === "presentation" && screen.access === "public" && !blocks.includes("presentation")));
    if (blocks.some(x => x === "dashboard") || blocks.length !== expected.length || expected.some(x => !blocks.includes(x)) || new Set(blocks).size !== blocks.length) issues.push(`${sc.id}: preserve cada bloco nativo exceto dashboard, exatamente uma vez.`);
    if (screen.blocks.includes("dashboard") && !sc.nodes.some(n => n.binding)) issues.push(`${sc.id}: painel sem vínculo.`);
  }
  if (s.bindings.some(b => !usedBindings.has(b.id))) issues.push("Vínculos sem peça de tela.");
  return issues.length ? { ok: false, issues } : { ok: true, synthesis: s };
}
export function renderSynthesis(sc: UniversalSynthesis["screens"][number], block: (b: BlockFamily) => string, route: (id: string) => string = () => "", slot: (id: string) => string = () => ""): { html: string; css: string } {
  const nodes = new Map(sc.nodes.map(n => [n.id, n]));
  const selector = (id: string) => `.nu-free[data-nu-screen="${sc.id}"] .nuf-${id}`;
  const rules = (mobile: boolean) => sc.nodes.map(n => { const styles = mobile ? n.mobile : n.styles; return styles.length ? `${selector(n.id)}{${styles.map(s => `${s.property}:${s.value}`).join(";")}}` : ""; }).join("");
  const draw = (id: string): string => {
    const n = nodes.get(id)!;
    return `<${n.tag} class="nuf-${n.id}"${n.target ? ` href="${e(route(n.target))}"` : ""}${n.binding ? ` data-nu-bind="${n.binding}"` : ""}>${n.slot ? slot(n.slot) : n.block ? block(n.block) : e(n.text ?? "") + n.children.map(draw).join("")}</${n.tag}>`;
  };
  return { html: `<div class="nu-free" data-nu-screen="${sc.id}">${draw(sc.root)}</div>`, css: rules(false) + `@media(max-width:700px){${rules(true)}}` };
}

/** The native compiler already owns navigation: remove only an inert duplicate brand/menu rail. */
export function removeDuplicateSynthesisRail(synthesis: UniversalSynthesis): UniversalSynthesis {
  const out: UniversalSynthesis = JSON.parse(JSON.stringify(synthesis));
  for (const sc of out.screens) {
    const root = sc.nodes.find(n => n.id === sc.root);
    if (!root || root.children.length !== 2) continue;
    const rail = sc.nodes.find(n => n.id === root.children[0]);
    if (!rail || rail.tag !== "aside") continue;
    const ids = new Set<string>(), queue = [rail.id];
    while (queue.length) { const id = queue.pop()!; if (ids.has(id)) break; ids.add(id); const n = sc.nodes.find(n => n.id === id); if (n) queue.push(...n.children); }
    if (sc.nodes.some(n => ids.has(n.id) && (n.binding || n.block))) continue;
    root.children = root.children.filter(id => !ids.has(id));
    root.styles = root.styles.filter(s => s.property !== "grid-template-columns");
    root.mobile = root.mobile.filter(s => s.property !== "grid-template-columns");
    sc.nodes = sc.nodes.filter(n => !ids.has(n.id));
  }
  return out;
}
