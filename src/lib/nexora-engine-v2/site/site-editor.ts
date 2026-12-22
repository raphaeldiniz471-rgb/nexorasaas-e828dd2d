/**
 * SITE LIVRE — edição pelo chat (puro). Lê o estado salvo em `#nx-data`, altera só o que foi pedido e remonta a
 * página pelo mesmo compilador da criação. Nunca remenda HTML à mão; pedido não entendido não muda nada.
 */
import { readFreeSite, type FreeSection, type FreeSpec } from "./free";
import { auditFreeSite, renderFreeSite, type FreeRender } from "./free-render";
import { renderShowcase, type ShowcaseRender } from "./showcase-render";
import type { ShowcaseSpec } from "./showcase";
import { applySiteSynthesis, savedSiteComposition } from "../universal/site-bridge";
import type { UniversalSynthesis } from "../universal/synthesis";

type SiteState = { kind: "site"; brand: string; site?: FreeSpec | null; showcase?: ShowcaseSpec | null; o: FreeRender & ShowcaseRender };
export type SiteEdit = { html: string; changes: string[]; missing: string[]; renamedTo: string | null };

const DATA = /<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/;
const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const unq = (s: string) => s.trim().replace(/^["“'«]+|["”'».!]+$/g, "").trim();
const hex6 = (c: string) => (/^#[0-9a-f]{3}$/i.test(c) ? "#" + [...c.slice(1)].map((x) => x + x).join("") : c).toLowerCase();

export function readSiteState(html: string): SiteState | null {
  try {
    const d = JSON.parse(html.match(DATA)?.[1] ?? "") as SiteState;
    return d && d.kind === "site" && d.o && (d.site || d.showcase) ? d : null;
  } catch { return null; }
}
export const isSiteDoc = (html: string): boolean => /<html[^>]*\bdata-app="site"/.test(html) && readSiteState(html) !== null;

function find(sections: FreeSection[], text: string): number {
  const t = flat(text);
  let best = -1, len = 0;
  sections.forEach((s, i) => { const n = flat(s.title); if (n.length > len && t.includes(n)) { best = i; len = n.length; } });
  return best;
}
/** Vitrine vira site livre quando o dono pede seções: a lista de itens passa a ser uma das seções. */
function toFree(sc: ShowcaseSpec): FreeSpec {
  return { v: 1, brand: sc.brand, title: null, lead: sc.statements[0] ?? null, heroPhoto: null, hero: "auto", sections: [{ id: "destaques-1", title: sc.heading ?? "Destaques", kind: "rich", photo: null, paras: sc.statements.slice(1), cards: [], show: { items: sc.items, modes: sc.modes } }], ctas: sc.ctas, dark: sc.dark, motion: sc.motion, accent: sc.accent };
}

export function editSite(html: string, prompt: string, pickColor: (t: string) => string | null, assetUrls: string[] = []): SiteEdit {
  const out: SiteEdit = { html, changes: [], missing: [], renamedTo: null };
  const st = readSiteState(html);
  if (!st) { out.missing.push("não encontrei os dados desta página"); return out; }
  const t = flat(prompt);
  const look: { dark: boolean; motion: boolean; accent: string | null; brand: string | null; ctas: string[] } = st.site ?? st.showcase!;
  const say = (m: string) => out.changes.push(m);

  // Seções: adicionar, remover e mover (a vitrine vira site livre na primeira seção nova).
  const add = prompt.match(/\b(?:adicion\w+|inclu\w+|cri\w+|coloqu\w+|acrescent\w+)\s+(?:um[a]?\s+|a\s+|o\s+)?(?:nova\s+)?(?:se[cç][aã]o|bloco|parte)\s+(?:de\s+|sobre\s+|chamad[oa]\s+)?([\s\S]{3,1500})/i);
  if (add) {
    const body = (add[1] ?? "").replace(/^["“]([^"”]+)["”]\s*(?:com|:)?\s*/, "$1: ").replace(/^([^:\n]{2,60}?)\s+com\s+/i, "$1: ");
    const got = readFreeSite(`site\nBase: a; b\n${/:/.test(body.split("\n")[0] ?? "") ? body : body.replace(/\n/, ":\n")}`)?.sections.filter((s) => s.id !== "base") ?? [];
    if (!got.length) out.missing.push('não entendi o conteúdo da nova seção — escreva assim: adicione a seção Diferenciais: item um; item dois; item três');
    else {
      const site = st.site ?? toFree(st.showcase!);
      const ids = new Set(site.sections.map((s) => s.id));
      for (const s of got) { let id = s.id; while (ids.has(id) || id === "contato") id = `${id}-2`; ids.add(id); site.sections.push({ ...s, id }); say(`Seção "${s.title}" adicionada.`); }
      st.site = site; st.showcase = null;
    }
  }
  const site = st.site ?? null;
  const rm = add ? null : prompt.match(/\b(?:remov\w+|tir\w+|exclu\w+|apag\w+|delet\w+)\s+(?:a\s+|o\s+)?(?:se[cç][aã]o|bloco|parte)\s+(?:d[eao]s?\s+)?(.{2,80})/i);
  if (rm) {
    const i = site ? find(site.sections, rm[1] ?? "") : -1;
    if (!site || i < 0) out.missing.push(`não achei a seção "${unq(rm[1] ?? "")}" nesta página`);
    else if (site.sections.filter((s) => s.kind !== "contact").length <= 1 && site.sections[i]?.kind !== "contact") out.missing.push("a página precisa manter pelo menos uma seção");
    else { say(`Seção "${site.sections[i]?.title}" removida.`); site.sections.splice(i, 1); }
  }
  const mv = add || rm ? null : prompt.match(/\b(?:mov\w+|lev\w+|sub\w+|desc\w+|coloqu\w+|pass\w+|troqu\w+)\s+(?:a\s+|o\s+)?(?:se[cç][aã]o|bloco|parte)\s+(?:d[eao]s?\s+)?(.{2,80}?)\s+(?:para|pra|pro)\s+(o\s+in[ií]cio|o\s+topo|cima|baixo|o\s+fim|o\s+final|antes\s+d[eao]s?\s+.{2,80}|depois\s+d[eao]s?\s+.{2,80})/i);
  if (mv) {
    const i = site ? find(site.sections, mv[1] ?? "") : -1, w = flat(mv[2] ?? "");
    if (!site || i < 0) out.missing.push(`não achei a seção "${unq(mv[1] ?? "")}" nesta página`);
    else {
      const [s] = site.sections.splice(i, 1);
      const ref = /^(antes|depois)/.test(w) ? find(site.sections, w) : -1;
      const to = /inicio|topo/.test(w) ? 0 : /fim|final/.test(w) ? site.sections.length : w === "cima" ? Math.max(0, i - 1) : w === "baixo" ? Math.min(site.sections.length, i + 1) : ref < 0 ? i : w.startsWith("antes") ? ref : ref + 1;
      if (s) { site.sections.splice(to, 0, s); if (to !== i) say(`Seção "${s.title}" movida.`); else out.missing.push("não entendi para onde mover a seção"); }
    }
  }

  // Textos da capa e nome.
  const nm = add ? null : prompt.match(/\b(?:nome|marca)\s+(?:d[aoe]\s+(?:site|p[aá]gina|empresa|marca|neg[oó]cio)\s*)?(?:para|pra|por|como|:|é)\s+(.{2,60})/i) ?? prompt.match(/\b(?:renomei\w+)\s+(?:o\s+site|a\s+p[aá]gina|a\s+marca)?\s*(?:para|pra|como)\s+(.{2,60})/i);
  if (nm) { const name = unq((nm[1] ?? "").split(/\s+e\s+(?:a|o|mud|troc)|[\n;]/i)[0] ?? ""); if (name && name !== st.brand) { say(`Nome mudou de "${st.brand}" para "${name}".`); look.brand = name; st.brand = name; st.o.brand = name; out.renamedTo = name; } }
  const ti = add ? null : prompt.match(/\b(?:t[ií]tulo|headline|chamada)(?:\s+principal)?(?:\s+d[aoe]\s+(?:capa|site|p[aá]gina|topo))?\s*(?:para|pra|por|como|:|é)\s+(.{3,140})/i);
  if (ti) { if (site) { site.title = unq((ti[1] ?? "").split(/[\n;]/)[0] ?? ""); say(`Título da capa atualizado para "${site.title}".`); } else out.missing.push("esta vitrine usa o nome como título; mude o nome ou adicione uma seção para liberar o título da capa"); }
  const sub = add ? null : prompt.match(/\b(?:subt[ií]tulo|slogan|frase(?:\s+principal)?)(?:\s+d[aoe]\s+(?:capa|site|p[aá]gina|topo))?\s*(?:para|pra|por|como|:|é)\s+(.{3,280})/i);
  if (sub) { const v = unq((sub[1] ?? "").split(/[\n;]/)[0] ?? ""); if (site) site.lead = v; else st.o.lead = v, st.showcase!.statements = [v, ...st.showcase!.statements.slice(1)]; say(`Frase da capa atualizada para "${v}".`); }
  const bt = add ? null : prompt.match(/\bbot[aã]o\b[^"“\n]{0,60}(?:para|pra|por|como|:)\s*["“]?([^"”\n]{3,40})["”]?/i);
  if (bt) { const v = unq(bt[1] ?? ""); if (v) { look.ctas = [v, ...look.ctas.slice(1)]; say(`Botão principal agora diz "${v}".`); } }

  // Aparência: cor de destaque, tema e movimento.
  if (!add && /\b(cor|destaque|detalhes?)\b/.test(t)) { const c = pickColor(prompt); if (c && /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(c) && hex6(c) !== (look.accent ?? "").toLowerCase()) { look.accent = hex6(c); say(`Cor de destaque alterada para ${look.accent}.`); } }
  const dark = /\b(tema|modo|fundo|visual)\s+(escuro|dark|preto|noturno)\b/.test(t) ? true : /\b(tema|modo|fundo|visual)\s+(claro|branco|light)\b/.test(t) ? false : null;
  if (dark !== null && dark !== look.dark) { look.dark = dark; say(dark ? "Tema escuro aplicado." : "Tema claro aplicado."); }
  const motion = /\b(sem|tir\w+|remov\w+|deslig\w+)\s+(?:as\s+|os\s+)?(anima|movimento|efeito)/.test(t) ? false : /\b(ativ\w+|lig\w+|coloqu\w+|quero|volt\w+)\s+(?:as\s+|os\s+|com\s+)?(anima|movimento|efeito)/.test(t) ? true : null;
  if (motion !== null && motion !== look.motion) { look.motion = motion; say(motion ? "Animações ligadas." : "Animações desligadas."); }

  // Contato real.
  const c = (st.o.contact ??= {});
  const wa = /whats|zap/.test(t) ? prompt.match(/(?:\+?55\s*)?\(?\d{2}\)?\s*9?\d{4}[-\s]?\d{4}/)?.[0]?.replace(/\D/g, "") : null;
  if (wa) { const n = wa.length <= 11 ? `55${wa}` : wa; if (n !== String(c.whatsapp ?? "").replace(/\D/g, "")) { c.whatsapp = n; say("WhatsApp de contato atualizado."); } }
  const em = /e-?mail/.test(t) ? prompt.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0] : null;
  if (em && em !== c.email) { c.email = em; say(`E-mail de contato atualizado para ${em}.`); }
  const tel = !wa && /\b(telefone|fone|celular)\b/.test(t) ? prompt.match(/(?:\+?55\s*)?\(?\d{2}\)?\s*9?\d{4}[-\s]?\d{4}/)?.[0]?.replace(/\D/g, "") : null;
  if (tel) { c.phone = tel.length <= 11 ? `55${tel}` : tel; say("Telefone de contato atualizado."); }
  const msg = prompt.match(/mensagem(?:\s+pronta)?\s*(?:para|pra|por|como|:)\s*["“]?([^"”\n]{3,400})/i)?.[1]?.trim();
  if (msg && msg !== c.message) { c.message = msg; say("Mensagem pronta de contato atualizada."); }

  // Foto anexada: capa, seção ou item citado pelo nome.
  const photo = assetUrls.find((u) => /^https?:\/\//i.test(u));
  if (photo) {
    const imgs = (st.o.userImages ??= []);
    const n = imgs.push(photo) - 1;
    const sec = site ? find(site.sections, prompt) : -1;
    const items = site ? site.sections.flatMap((s) => s.show?.items ?? []) : st.showcase?.items ?? [];
    const it = items.find((x) => t.includes(flat(x.name)));
    if (it) { it.photo = n; say(`Foto de "${it.name}" trocada.`); }
    else if (site && sec >= 0 && site.sections[sec]) { site.sections[sec]!.photo = n; say(`Foto da seção "${site.sections[sec]!.title}" trocada.`); }
    else if (site && /\b(capa|topo|hero|banner|fundo|principal)\b/.test(t)) { site.heroPhoto = n; say("Foto da capa trocada."); }
    else { imgs.pop(); out.missing.push("recebi a foto, mas não entendi onde usar — diga o nome do item, da seção ou \"capa\""); }
  }

  if (!out.changes.length) { if (!out.missing.length) out.missing.push('não entendi o ajuste — exemplos: "mude a cor para dourado", "tema claro", "mude o título para …", "adicione a seção Diferenciais: a; b; c", "remova a seção Depoimentos", "mova a seção Galeria para o início", "WhatsApp (11) 99999-0000"'); return out; }
  const next = st.site ? renderFreeSite(st.site, st.o) : renderShowcase(st.showcase!, st.o);
  if (st.site && auditFreeSite(next).length) { out.changes = []; out.renamedTo = null; out.missing.push("a alteração deixaria a página com um atalho sem destino, então nada foi mudado"); return out; }
  const saved = savedSiteComposition(html) as UniversalSynthesis | null;
  if (saved && st.site) {
    // Appearance/contact changes re-use the owner's composition; explicit copy changes patch only matching nodes.
    const edited = structuredClone(saved);
    const before = readSiteState(html);
    const replace = new Map<string, string>();
    if (before?.site?.title && st.site.title) replace.set(before.site.title, st.site.title);
    if (before?.site?.lead && st.site.lead) replace.set(before.site.lead, st.site.lead);
    if (before?.brand && st.brand !== before.brand) replace.set(before.brand, st.brand);
    for (const sc of edited.screens) for (const n of sc.nodes) if (n.text && replace.has(n.text)) n.text = replace.get(n.text)!;
    const kept = applySiteSynthesis(next, edited);
    if (!kept) {
      out.changes = []; out.renamedTo = null;
      out.missing.push("não consegui preservar a composição deste site com esse ajuste; nada foi alterado");
      return out;
    }
    out.html = kept;
  } else out.html = next;
  return out;
}
