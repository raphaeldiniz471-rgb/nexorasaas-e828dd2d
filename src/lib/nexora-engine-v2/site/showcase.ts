/**
 * VITRINE RICA DE SITE — leitura (puro).
 * Site que declara itens em blocos ("1. Nome (Foto 1)" + linhas "Rótulo: valor") vira uma vitrine
 * montada só com o que o dono escreveu: nomes, preços, destaques, frases e botões. Nada é inventado.
 */
import { USER_ASSETS_MARKER } from "../../user-assets";

export type ShowcaseMode = "rent" | "sale" | "other";
export type ShowcasePrice = { label: string; kind: ShowcaseMode; text: string; value: number; period: string | null };
export type ShowcaseItem = { name: string; tag: string | null; note: string | null; photo: number | null; prices: ShowcasePrice[]; features: string[]; details: Array<{ label: string; text: string }> };
export type ShowcaseSpec = { brand: string | null; heading: string | null; items: ShowcaseItem[]; statements: string[]; ctas: string[]; dark: boolean; modes: ShowcaseMode[]; motion: boolean; accent: string | null };

export const SITE = /\b(site|landing\s*page|p[aá]gina)\b/i;
const NOT_SITE = /\b(aplicativos?|apps?|saas|crm|erp|loja|e-?commerce|carrinho|checkout|delivery|card[aá]pio|marketplace)\b/i;
const HEAD = /^\s*(?:\d{1,2}[.)]\s+|(?=[A-Za-zÀ-ú]+\s+\d{1,2}\s*[:—–-]\s))(.+)$/;
const SUB = /^\s*[-–•*]\s+(.+)$/;
const MONEY = /R\$\s?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{2}))?/;
const FEATURES = /destaques?|comodidades?|diferenciais|inclu[ií]|itens|caracter[ií]sticas|amenidades|vantagens/i;
const INSTRUCTION = /^(use|usar|aplique|crie|criar|fa[cç]a|foque|adicione|inclua|coloque|quero|preciso|gere|mostre|exiba|deixe|mantenha|sem|com|n[aã]o|nunca|evite|utilize|apresente|escolha|bot[aã]o|bot[oõ]es|seletor|grade|hero|paleta|anima\w*|tipografia|vitrine|se[cç][aã]o|se[cç][oõ]es|layout|design|menu|rodap[eé]|cabe[cç]alho|p[aá]gina|site)\b/i;
const STATES = /\b(s[aã]o|é|est[aã]o|possui|possuem|t[eê]m|oferece|oferecem|inclui|incluem|conta com|contam com|entregues?|localizad[oa]s?|ficam?)\b/i;

export const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
export const tidy = (s: string) => s.replace(/\*\*/g, "").replace(/\s+/g, " ").replace(/[.;,\s]+$/, "").trim();

/** Texto do dono, sem o bloco técnico de anexos. */
export function ownText(prompt: string): string {
  const raw = String(prompt ?? "");
  const i = raw.indexOf(USER_ASSETS_MARKER);
  return i < 0 ? raw : raw.slice(0, i);
}

/** "a, b, c e d" → itens; o último só se divide em " e " quando há lista e os dois lados são itens inteiros. */
export function splitFeatures(value: string): string[] {
  const parts = value.split(/[,;]\s+/).map(tidy).filter(Boolean);
  const last = parts[parts.length - 1] ?? "";
  const cut = last.lastIndexOf(" e ");
  if (parts.length >= 3 && cut > 0) {
    const a = last.slice(0, cut).trim(), b = last.slice(cut + 3).trim();
    if (a.length >= 8 && b.length >= 8) parts.splice(parts.length - 1, 1, a, b);
  }
  return parts.filter((x) => x.length >= 2 && x.length <= 120).map(cap).slice(0, 16);
}

function priceOf(label: string, value: string): ShowcasePrice | null {
  const m = value.match(MONEY);
  if (!m) return null;
  const all = `${label} ${value}`;
  const monthly = /\/\s*m[eê]s|por\s+m[eê]s|mensal|ao\s+m[eê]s/i.test(all);
  const kind: ShowcaseMode = /loca[cç][aã]o|alug/i.test(all) || monthly ? "rent" : /compra|venda|[aà]\s+vista|aquisi/i.test(all) ? "sale" : "other";
  return { label: tidy(label), kind, text: `R$ ${m[1]}${m[2] ? `,${m[2]}` : ""}`, value: Number(String(m[1]).replace(/\./g, "")) + (m[2] ? Number(m[2]) / 100 : 0), period: monthly ? "mês" : null };
}

function headOf(text: string): Pick<ShowcaseItem, "name" | "tag" | "note" | "photo"> | null {
  let t = tidy(text);
  const note = t.match(/\(([^)]{2,120})\)\s*$/);
  if (note) t = tidy(t.slice(0, note.index));
  const tag = t.match(/^([A-Za-zÀ-ú]+\s+\d{1,2})\s*[:—–-]\s+(.+)$/);
  const name = tidy(tag ? tag[2] ?? "" : t).replace(/^["“]|["”]$/g, "");
  if (name.length < 2 || name.length > 80 || /R\$/.test(name) || INSTRUCTION.test(name)) return null;
  const ph = (note?.[1] ?? "").match(/\b(?:foto|imagem)\s*(\d{1,2})\b/i);
  const label = note ? tidy((note[1] ?? "").replace(/^\s*(?:foto|imagem)\s*\d{0,2}\s*[-–—:]?\s*/i, "")) : "";
  return { name, tag: tag ? tidy(tag[1] ?? "") : null, note: label || null, photo: ph ? Number(ph[1]) - 1 : null };
}

/** Itens declarados em blocos ("1. Nome (Foto 1)" + sub-linhas "Rótulo: valor"); só entra quem tem preço. */
export function readItems(lines: string[]): { items: ShowcaseItem[]; used: Set<number>; first: number } {
  const items: ShowcaseItem[] = [];
  const used = new Set<number>();
  let first = -1;
  for (let i = 0; i < lines.length; i++) {
    const h = (lines[i] ?? "").match(HEAD);
    if (!h || SUB.test(lines[i] ?? "")) continue;
    const head = headOf(h[1] ?? "");
    if (!head) continue;
    const it: ShowcaseItem = { ...head, prices: [], features: [], details: [] };
    const mine = [i];
    for (let j = i + 1; j < lines.length; j++) {
      const s = (lines[j] ?? "").match(SUB);
      if (!s) break;
      mine.push(j);
      const row = tidy(s[1] ?? "");
      const kv = row.match(/^([^:]{2,40}):\s*(.+)$/);
      if (!kv) { if (row.length <= 120) it.features.push(cap(row)); continue; }
      const price = priceOf(kv[1] ?? "", kv[2] ?? "");
      if (price) it.prices.push(price);
      else if (FEATURES.test(kv[1] ?? "")) it.features.push(...splitFeatures(kv[2] ?? ""));
      else it.details.push({ label: tidy(kv[1] ?? ""), text: tidy(kv[2] ?? "") });
    }
    if (!it.prices.length) continue;
    if (first < 0) first = i;
    for (const k of mine) used.add(k);
    items.push(it);
    i = mine[mine.length - 1] ?? i;
  }
  return { items, used, first };
}
export const isRichList = (items: ShowcaseItem[]): boolean => items.length >= 2 && items.filter((x) => x.prices.length >= 2 || x.features.length >= 1 || x.details.length >= 1).length >= 2;
/** Modalidades que todo item oferece; o seletor só existe com as duas. */
export function modesOf(items: ShowcaseItem[]): ShowcaseMode[] {
  const m = (["rent", "sale"] as ShowcaseMode[]).filter((k) => items.every((x) => x.prices.some((p) => p.kind === k)));
  return m.length === 2 ? m : [];
}

/** Lê a vitrine; null quando o pedido não é um site com itens declarados em blocos. */
export function readShowcase(prompt: string): ShowcaseSpec | null {
  const text = ownText(prompt);
  if (!SITE.test(text) || NOT_SITE.test(text)) return null;
  const lines = text.split(/\r?\n/);
  const { items, used, first } = readItems(lines);
  if (!isRichList(items)) return null;

  let heading: string | null = null;
  for (let i = first - 1; i >= 0 && i >= first - 3; i--) {
    const l = tidy((lines[i] ?? "").replace(/^[#\s]+/, ""));
    if (!l) continue;
    if (/:$/.test((lines[i] ?? "").trim()) && l.length <= 60 && !SUB.test(lines[i] ?? "")) {
      const h = l.replace(/:$/, "").replace(/^(?:os|as|o|a)\s+/i, "").replace(/^\d+\s+/, "").trim();
      heading = /[a-zà-ú]/.test(h) ? cap(h) : cap(h.toLowerCase());
    }
    break;
  }

  const statements: string[] = [], ctas: string[] = [];
  lines.forEach((raw, i) => {
    if (used.has(i)) return;
    const l = tidy(raw.replace(/^\s*[-–•*]\s+/, ""));
    if (/bot[aã]o|bot[oõ]es|\bcta\b/i.test(l)) for (const q of l.matchAll(/["“]([^"”]{3,40})["”]/g)) { const c = tidy(q[1] ?? ""); if (c && !ctas.includes(c)) ctas.push(c); }
    if (l.length < 30 || l.length > 240 || /:$/.test(l) || INSTRUCTION.test(l) || !STATES.test(l) || /\b(anex\w*|prompt|projeto)\b/i.test(l)) return;
    if (!statements.includes(l)) statements.push(l);
  });

  const brand = text.match(/chamad[oa]\s+["“]([^"”\n]{2,60})["”]/i)?.[1]?.trim() ?? null;
  const dark = /\b(dark|escur[oa]|preto|noturn[oa])\b/i.test(text) && !/\b(tema\s+claro|fundo\s+(?:branco|claro))\b/i.test(text);
  // Movimento é padrão da vitrine; o dono desliga escrevendo "sem animações". Cor de destaque só quando escrita em #rrggbb.
  const motion = !/\bsem\s+(?:nenhum[a]?\s+)?(?:anima|movimento|efeito)/i.test(text);
  const accent = text.match(/#[0-9a-f]{6}\b/i)?.[0] ?? null;
  return { brand, heading, items: items.slice(0, 24), statements: statements.slice(0, 4), ctas: ctas.slice(0, 3), dark, modes: modesOf(items), motion, accent };
}

export const isShowcaseSite = (prompt: string): boolean => readShowcase(prompt) !== null;

/** Foto de cada item: a citada ("Foto 2") vence; as demais seguem a ordem dos anexos; sem anexo → sem foto (nunca aleatória). */
export function mapShowcasePhotos(items: ShowcaseItem[], userImages: string[]): Array<string | null> {
  const imgs = userImages.map((u) => /^https?:\/\//i.test(u) ? u : "");
  const out: Array<string | null> = items.map((x) => (x.photo !== null && imgs[x.photo] ? imgs[x.photo] ?? null : null));
  const free = imgs.filter((u) => u && !out.includes(u));
  return out.map((u, i) => items[i]?.photo !== null ? u : u ?? free.shift() ?? null);
}
