/**
 * SITE LIVRE — leitura (puro).
 * A página nasce das seções que o dono escreveu, na ordem em que escreveu. O formato de cada seção vem
 * da forma do conteúdo (lista com preço, perguntas, números, passos, fotos, texto), nunca de um molde fixo.
 * Nada é inventado: seção sem conteúdo do dono não existe.
 */
import { cap, isRichList, modesOf, ownText, readItems, SITE, splitFeatures, tidy, type ShowcaseSpec } from "./showcase";

export type FreeKind = "text" | "features" | "items" | "rich" | "steps" | "stats" | "faq" | "quotes" | "gallery" | "contact";
export type FreeCard = { title: string; text: string | null; price: string | null; photo: number | null };
export type FreeSection = { id: string; title: string; kind: FreeKind; photo: number | null; paras: string[]; cards: FreeCard[]; show: Pick<ShowcaseSpec, "items" | "modes"> | null };
export type FreeSpec = { v: 1; brand: string | null; title: string | null; lead: string | null; heroPhoto: number | null; hero: "auto" | "split"; sections: FreeSection[]; ctas: string[]; dark: boolean; motion: boolean; accent: string | null };

const NOT_FREE = /\b(aplicativos?|apps?|saas|crm|erp|e-?commerce|carrinho|checkout|delivery|marketplace|loja\s+(?:virtual|online))\b/i;
/** Explicit site intent wins over a business noun such as catálogo; app requests stay outside this reader. */
export const isSiteIntent = (prompt: string): boolean => {
  const text = ownText(prompt);
  const first = text.split(/[.!?\n]/)[0] ?? "";
  const site = first.search(SITE), other = first.search(NOT_FREE);
  return site >= 0 && (other < 0 || site < other);
};
const BULLET = /^\s*(?:[-–•*]|\d{1,2}[.)])\s+/;
const NUMBERED = /^\s*(?:\d{1,2}[.)]|(?:passo|etapa)\s+\d{1,2}\s*[:—–-])\s*/i;
const PHOTO = /\(?\b(?:foto|imagem)\s*(\d{1,2})\b\s*(?:[-–—:]\s*([^)\n]{2,80}))?\)?/i;
const MONEY = /R\$\s?\d[\d.]*(?:,\d{2})?(?:\s*\/\s*[a-zà-ú]+|\s+por\s+[a-zà-ú]+|\s+mensais)?/i;
/** Rótulos que configuram a página ou trazem contato: nunca viram seção. */
const CONFIG = /^(whats\s?app|zap|telefone|fone|celular|contato\s+por|e-?mail|endere[cç]o|hor[aá]rios?|instagram|facebook|linkedin|tiktok|youtube|site|dom[ií]nio|cor(?:es)?|tema|paleta|fontes?|tipografia|estilo|design|visual|nome|marca|logo|p[uú]blico(?:-alvo)?|objetivo|tom(?:\s+de\s+voz)?|cta|bot[aã]o|bot[oõ]es|anima\w*|efeitos?|observa\w*|obs|importante|idioma)\b/i;
const TITLE_KEY = /^(t[ií]tulo(?:\s+principal)?|headline|chamada(?:\s+principal)?)$/i;
const LEAD_KEY = /^(subt[ií]tulo|slogan|frase(?:\s+principal)?|descri[cç][aã]o|texto(?:\s+de\s+apoio)?)$/i;
const HERO = /^(hero|capa|topo|abertura|banner|primeira\s+dobra|se[cç][aã]o\s+inicial)\b/i;
const CONTACT = /^(contatos?|fale\s+conosco|fale\s+com\b|localiza[cç][aã]o|onde\s+estamos|como\s+chegar|atendimento)\b/i;
const SKIP = /^(rodap[eé]|footer|menu|navega[cç][aã]o|cabe[cç]alho|header|identidade(?:\s+visual)?|diretrizes?|requisitos?|regras?|instru[cç][oõ]es|observa[cç][oõ]es|estilo|design|anima[cç][oõ]es|tecnologias?)\b/i;
const META = /^(se[cç][oõ]es|estrutura|blocos|conte[uú]do(?:\s+da\s+p[aá]gina)?|p[aá]gina)\b/i;
const INSTR = /^(use|usar|aplique|crie|criar|fa[cç]a|foque|adicione|inclua|coloque|quero|preciso|gere|mostre|exiba|deixe|mantenha|utilize|apresente|escolha|garanta|evite|nunca|bot[aã]o|bot[oõ]es|seletor|layout|design|efeitos?|estilo|anima\w*)\b/i;
const DESIGN = /\b(hover|glassmorphism|parallax|scroll|responsiv\w+|tipografia|paleta|gradiente|fade|microintera\w+|anex\w+|prompt|mobile[- ]first)\b/i;
const STATES = /\b(s[aã]o|é|est[aã]o|possui|possuem|t[eê]m|oferece|oferecem|inclui|incluem|conta com|contam com|entregues?|localizad[oa]s?|ficam?|atende|atendemos|somos|fazemos|trabalhamos)\b/i;

const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const unq = (s: string) => tidy(s).replace(/^["“'«]+|["”'»]+$/g, "").trim();
const indent = (l: string) => l.length - l.trimStart().length;
const isInstr = (l: string) => INSTR.test(l) || DESIGN.test(l);

type Head = { title: string; rest: string };
/** Linha que abre uma seção: "## X", "**X**", "Seção 2 - X", "X:" sozinho, CAIXA ALTA ou "X: texto corrido". */
function headerOf(raw: string, next: string): Head | null {
  const l = raw.trim();
  if (!l) return null;
  const md = l.match(/^#{1,4}\s+(.+?)\s*:?\s*$/) ?? l.match(/^\*\*(.+?)\*\*\s*:?\s*$/);
  if (md) return { title: md[1] ?? "", rest: "" };
  const sec = l.match(/^(?:\d{1,2}[.)]\s*)?(?:se[cç][aã]o|sess[aã]o|bloco)\s*\d{0,2}\s*[:—–-]\s*([^:]{2,60})(?::\s*(.*))?$/i);
  if (sec) return { title: sec[1] ?? "", rest: sec[2] ?? "" };
  if (/^[-–•*]\s/.test(l)) return null;
  const alone = l.match(/^(?:\d{1,2}[.)]\s+)?([^:]{2,60}):$/);
  if (alone) return { title: alone[1] ?? "", rest: "" };
  if (/^\d{1,2}[.)]\s/.test(l)) return null;
  if (/^[A-ZÀ-Ú0-9][A-ZÀ-Ú0-9 &/–-]{2,58}$/.test(l) && /[A-ZÀ-Ú]{3}/.test(l) && next.trim()) return { title: l, rest: "" };
  const inline = l.match(/^([A-Za-zÀ-ú][^:.!?]{1,38}):\s+(\S.{7,})$/);
  if (inline && (inline[1] ?? "").split(/\s+/).length <= 5 && !/\d$/.test(inline[1] ?? "") && !/^https?$/i.test(inline[1] ?? "")) return { title: inline[1] ?? "", rest: inline[2] ?? "" };
  return null;
}

function photoOf(text: string): { text: string; photo: number | null; note: string | null } {
  const m = text.match(PHOTO);
  if (!m) return { text, photo: null, note: null };
  return { text: tidy(text.replace(m[0], " ").replace(/\(\s*\)/g, " ")), photo: Number(m[1]) - 1, note: m[2] ? tidy(m[2]) : null };
}

/** "Título: texto" ou "Título - texto" de um item de lista; preço sai do texto. */
function cardOf(row: string): FreeCard | null {
  const p = photoOf(row);
  let t = p.text;
  const money = t.match(MONEY);
  const price = money ? tidy(money[0]) : null;
  if (money) t = tidy(t.replace(money[0], " ").replace(/\s[-–—:]\s*$/, "").replace(/\(\s*\)/g, ""));
  const kv = t.match(/^([^:]{2,70}):\s+(.{2,})$/) ?? t.match(/^(.{2,70}?)\s+[-–—]\s+(.{2,})$/);
  const title = cap(unq((kv ? kv[1] : t) ?? "").replace(/[-–—:\s]+$/, "")), text = kv ? cap(tidy(kv[2] ?? "").replace(/^[-–—:\s]+/, "")) : null;
  if (!title && !p.note) return null;
  return { title: (title || p.note || "").slice(0, 160), text: text ? text.slice(0, 400) : null, price, photo: p.photo };
}

type Row = { t: string; list: boolean; num: boolean };
function shape(rows: Row[]): { kind: FreeKind; cards: FreeCard[]; paras: string[] } | null {
  const list = rows.filter((r) => r.list), paras = rows.filter((r) => !r.list).map((r) => r.t.slice(0, 700)).slice(0, 6);
  const mk = (kind: FreeKind, cards: Array<FreeCard | null>) => ({ kind, cards: cards.filter((c): c is FreeCard => !!c).slice(0, 24), paras });
  // Perguntas e respostas: "P: … / R: …", pergunta numa linha e resposta na seguinte, ou "Pergunta? Resposta".
  const pairs: FreeCard[] = [];
  for (let i = 0; i < rows.length; i++) {
    const a = (rows[i]?.t ?? "").replace(/^(?:p|pergunta)\s*[:.-]\s*/i, ""), b = rows[i + 1]?.t ?? "";
    const same = a.match(/^(.{6,160}\?)\s+(.{3,})$/);
    if (same) pairs.push({ title: same[1] ?? "", text: (same[2] ?? "").replace(/^(?:r|resposta)\s*[:.-]\s*/i, ""), price: null, photo: null });
    else if (/\?$/.test(a) && b && !/\?$/.test(b)) { pairs.push({ title: a, text: b.replace(/^(?:r|resposta)\s*[:.-]\s*/i, ""), price: null, photo: null }); i++; }
  }
  if (pairs.length && pairs.length * 2 >= rows.length) return { kind: "faq", cards: pairs.slice(0, 12), paras: [] };
  const src = list.length ? list : rows.length >= 2 && rows.every((r) => r.t.length <= 60) ? rows : [];
  if (!src.length) return paras.length ? { kind: "text", cards: [], paras } : null;
  if (src === rows) paras.length = 0;
  const quotes = src.map((r) => r.t.match(/^["“](.{8,400})["”]\s*[-–—,]\s*(.{2,80})$/));
  if (quotes.every(Boolean)) return mk("quotes", quotes.map((q) => ({ title: tidy(q?.[2] ?? ""), text: tidy(q?.[1] ?? ""), price: null, photo: null })));
  if (src.every((r) => PHOTO.test(r.t) && r.t.replace(PHOTO, "").replace(/[\s()\-–—:.,]/g, "").length < 3)) return mk("gallery", src.map((r) => { const p = photoOf(r.t); return { title: p.note ?? "", text: null, price: null, photo: p.photo }; }));
  const stats = src.map((r) => MONEY.test(r.t) ? null : r.t.match(/^(\+?\s?\d[\d.,]*\s?(?:%|k|mil|milh[õo]es|\+)?)\s+(?:de\s+)?(.{3,70})$/i));
  if (src.length >= 2 && stats.every(Boolean)) return mk("stats", stats.map((s) => ({ title: tidy(s?.[1] ?? "").replace(/\s+/g, ""), text: cap(tidy(s?.[2] ?? "")), price: null, photo: null })));
  const cards = src.map((r) => cardOf(r.t));
  if (src.filter((r) => MONEY.test(r.t)).length >= Math.max(1, Math.ceil(src.length / 2))) return mk("items", cards);
  if (src.length >= 2 && src.every((r) => r.num)) return mk("steps", cards);
  return mk("features", cards);
}

/** Corpo em uma linha ("a; b; c" ou "a, b e c") vira lista; texto corrido fica parágrafo. */
function inlineRows(rest: string): Row[] {
  const semi = rest.split(/;\s+|\s+\|\s+/).map(tidy).filter(Boolean);
  if (semi.length >= 2) return semi.map((t) => ({ t, list: true, num: false }));
  const parts = splitFeatures(rest);
  if (parts.length >= 3 && parts.every((x) => x.length <= 48) && !/[.!?]\s+[A-ZÀ-Ú]/.test(rest)) return parts.map((t) => ({ t, list: true, num: false }));
  return [{ t: tidy(rest), list: false, num: false }];
}

const slug = (s: string) => flat(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);

/** A short site is valid too. allowImplicit is only used after all application paths were excluded. */
export function readFreeSite(prompt: string, allowImplicit = false): FreeSpec | null {
  const text = ownText(prompt).replace(/([^\d\s][.!?])[ \t]+(?=[A-ZÀ-Ú][A-Za-zÀ-ú -]{1,30}:\s)/g, "$1\n");
  if (!text.trim() || (!allowImplicit && !isSiteIntent(text))) return null;
  const lines = text.split(/\r?\n/);
  const spec: FreeSpec = { v: 1, brand: text.match(/chamad[oa]\s+["“]([^"”\n]{2,60})["”]/i)?.[1]?.trim() ?? text.match(/^(?:nome(?:\s+do\s+(?:site|est[uú]dio|neg[oó]cio|projeto|marca))?|marca)\s*:\s*([^\n]{2,60})/im)?.[1]?.trim() ?? null, title: null, lead: null, heroPhoto: null, hero: "auto", sections: [], ctas: [], dark: false, motion: true, accent: null };
  type Open = { title: string; heading?: string; raw: string[]; rest: string; at: number };
  const blocks: Open[] = [];
  let cur: Open | null = null, meta = -1;
  const loose: Row[] = [];
  let looseAt = -1;
  const statements: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? "", l = raw.trim();
    if (!l) continue;
    const body = tidy(l.replace(BULLET, ""));
    if (/bot[aã]o|bot[oõ]es|\bcta\b/i.test(body)) for (const q of body.matchAll(/["“]([^"”]{3,40})["”]/g)) { const c = tidy(q[1] ?? ""); if (c && !spec.ctas.includes(c)) spec.ctas.push(c); }
    const kv = body.match(/^([^:]{1,40}):\s*(.+)$/);
    if (kv && /^bot[aã]o(?:\s+principal)?$/i.test(tidy(kv[1] ?? ""))) {
      const label = unq(kv[2] ?? "").slice(0, 40);
      if (label && !spec.ctas.includes(label)) spec.ctas.push(label);
      continue;
    }
    if (kv && TITLE_KEY.test(tidy(kv[1] ?? ""))) {
      if (cur && !HERO.test(cur.title)) cur.heading = unq(kv[2] ?? "");
      else spec.title = unq(kv[2] ?? "").slice(0, 140);
      continue;
    }
    if (kv && LEAD_KEY.test(tidy(kv[1] ?? ""))) {
      if (cur && !HERO.test(cur.title)) cur.raw.push(unq(kv[2] ?? ""));
      else spec.lead = unq(kv[2] ?? "").slice(0, 280);
      continue;
    }
    if (kv && /^mensagem(?:\s+pronta)?$/i.test(tidy(kv[1] ?? ""))) continue;
    if (kv && CONFIG.test(tidy(kv[1] ?? ""))) continue;
    if (/^(?:p|pergunta|r|resposta)\s*:/i.test(body) && !cur) { if (looseAt < 0) looseAt = blocks.length; loose.push({ t: body, list: false, num: false }); continue; }
    // Lista de seções ("SEÇÕES: 1. Sobre: … 2. Diferenciais: …"): cada item do primeiro nível abre uma seção.
    if (meta >= 0 && indent(raw) <= meta && BULLET.test(raw)) {
      const m = body.match(/^([^:]{2,60}?)(?::\s*(.*))?$/);
      cur = { title: m?.[1] ?? body, raw: [], rest: m?.[2] ?? "", at: i };
      blocks.push(cur);
      continue;
    }
    const h = headerOf(raw, lines[i + 1] ?? "");
    if (h && !CONFIG.test(tidy(h.title)) && !(cur && /^(?:p|pergunta|r|resposta)$/i.test(h.title))) {
      meta = -1;
      if (META.test(tidy(h.title)) && !h.rest) { const nx = lines.slice(i + 1).find((x) => x.trim()); meta = nx && BULLET.test(nx) ? indent(nx) : -1; cur = null; if (meta >= 0) continue; }
      cur = { title: h.title, raw: [], rest: h.rest, at: i };
      blocks.push(cur);
      continue;
    }
    if (cur) cur.raw.push(raw);
    else if (body.length >= 30 && body.length <= 240 && !isInstr(body) && STATES.test(body) && !/:$/.test(body) && !statements.includes(body)) statements.push(body);
  }
  if (loose.length) blocks.splice(looseAt, 0, { title: "Perguntas frequentes", raw: [], rest: "", at: -1 });
  const ids = new Set<string>(["inicio", "destaques"]);
  for (const b of blocks) {
    const ph = photoOf(tidy((b.heading ?? b.title).replace(/\*\*/g, "")));
    const quoted = ph.text.match(/["“]([^"”]{4,140})["”]/)?.[1] ?? null;
    let title = unq(ph.text.replace(/^(?:os|as|o|a)\s+(?=\d)/i, "")).replace(/^\d+\s+/, "");
    title = /[a-zà-ú]/.test(title) ? cap(title) : cap(title.toLowerCase());
    const rows: Row[] = b.at < 0 ? loose : [...(b.rest ? inlineRows(b.rest) : []), ...b.raw.map((r) => ({ t: tidy(r.replace(BULLET, "").replace(NUMBERED, "")), list: BULLET.test(r), num: NUMBERED.test(r) }))].filter((r) => r.t.length >= 2 && !isInstr(r.t) && !/^[^:]{1,40}:\s*$/.test(r.t));
    if (HERO.test(title)) {
      if (ph.photo !== null) spec.heroPhoto = ph.photo;
      if (/dividid|split|lado\s+a\s+lado|duas\s+colunas/i.test(`${b.title} ${b.raw.join(" ")}`)) spec.hero = "split";
      if (quoted && !spec.title) spec.title = quoted;
      for (const r of rows) { const p = photoOf(r.t); if (p.photo !== null && spec.heroPhoto === null) spec.heroPhoto = p.photo; if (!p.text || p.text.length < 4) continue; if (!spec.title && p.text.length <= 110) spec.title = unq(p.text); else if (!spec.lead) spec.lead = unq(p.text).slice(0, 280); }
      continue;
    }
    if (!title || title.length > 70 || SKIP.test(title) || INSTR.test(title)) continue;
    let id = slug(title) || `secao-${spec.sections.length + 1}`;
    while (ids.has(id) || /^item-\d+$/.test(id)) id = `${id}-2`;
    const base = { id, title, photo: ph.photo, paras: [] as string[], cards: [] as FreeCard[], show: null };
    if (CONTACT.test(b.title)) { if (!spec.sections.some((s) => s.kind === "contact")) { ids.add(id); spec.sections.push({ ...base, kind: "contact" }); } continue; }
    const rich = readItems(b.raw);
    const got: FreeSection | null = isRichList(rich.items) ? { ...base, kind: "rich", show: { items: rich.items.slice(0, 24), modes: modesOf(rich.items) } } : (() => { const s = shape(rows); return s && (s.cards.length || s.paras.length) ? { ...base, ...s } : null; })();
    if (!got) continue;
    ids.add(id);
    spec.sections.push(got);
  }
  spec.sections = spec.sections.slice(0, 14);
  if (!spec.lead && statements[0]) spec.lead = statements[0];
  spec.ctas = spec.ctas.slice(0, 3);
  spec.dark = /\b(dark|escur[oa]|preto|noturn[oa])\b/i.test(text) && !/\b(tema\s+claro|fundo\s+(?:branco|claro))\b/i.test(text);
  spec.motion = !/\bsem\s+(?:nenhum[a]?\s+)?(?:anima|movimento|efeito)/i.test(text);
  spec.accent = text.match(/#[0-9a-f]{6}\b/i)?.[0] ?? null;
  return spec;
}

export const isFreeSite = (prompt: string): boolean => readFreeSite(prompt) !== null;
/** Linhas em que o dono fala de cor: só delas sai uma cor dita por nome ("dourado"), nunca do conteúdo. */
export const colorHint = (prompt: string): string => ownText(prompt).split(/\r?\n|(?<=[.!?])\s+/).filter((l) => /\b(cor(?:es)?|paleta|destaque|tons?|detalhes)\b/i.test(l)).join("\n");

/** Foto de cada lugar: a citada ("Foto 2") vence e nunca é trocada; anexos não citados entram, em ordem, na capa, nos itens e nos textos. */
export function mapFreePhotos(spec: FreeSpec, userImages: string[]): { hero: string | null; sections: Array<{ img: string | null; cards: Array<string | null> }> } {
  const imgs = userImages.map((u) => (/^https?:\/\//i.test(u) ? u : ""));
  const cited = new Set<number>();
  const cite = (n: number | null) => { if (n !== null) cited.add(n); };
  cite(spec.heroPhoto);
  for (const s of spec.sections) { cite(s.photo); s.cards.forEach((c) => cite(c.photo)); s.show?.items.forEach((x) => cite(x.photo)); }
  const spare = imgs.filter((u, i) => u && !cited.has(i));
  const at = (n: number | null) => (n === null ? null : imgs[n] || null);
  const take = (n: number | null) => (n === null ? spare.shift() ?? null : at(n));
  const hero = take(spec.heroPhoto);
  const sections = spec.sections.map((s) => ({ img: s.kind === "text" ? null : at(s.photo), cards: s.kind === "rich" ? (s.show?.items ?? []).map((x) => take(x.photo)) : s.kind === "gallery" ? s.cards.map((c) => take(c.photo)) : s.cards.map((c) => at(c.photo)) }));
  spec.sections.forEach((s, i) => { const slot = sections[i]; if (slot && s.kind === "text") slot.img = take(s.photo); });
  return { hero, sections };
}
