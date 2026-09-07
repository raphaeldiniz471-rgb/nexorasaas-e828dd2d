/**
 * FACTS EXTRACTOR — leitura ESTRUTURADA do briefing.
 *
 * Serviços, preços, endereço, horários, equipe e depoimentos deixam de ser
 * texto solto e passam a existir como dado. Nada aqui inventa informação:
 * o que não estiver escrito no pedido simplesmente não é retornado.
 */
import type { ServiceFact, TestimonialFact } from "./types";

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

const HEADER_ANY =
  /^\s*(servi[çc]os?|card[áa]pio|produtos?|pre[çc]os?|valores|hor[áa]rios?|funcionamento|endere[çc]o|localiza[çc][ãa]o|whats?app|telefone|contatos?|diferenciais?|diferencial|p[úu]blico|objetivo|posicionamento|equipe|time|profissionais|depoimentos?|processo|etapas|experi[êe]ncia|tom|refer[êe]ncias?)\b[^\n]{0,24}:\s*/i;

/** Lê um bloco: conteúdo inline após o cabeçalho + linhas seguintes até o próximo cabeçalho. */
export function readBlock(prompt: string, headerRx: RegExp): string[] {
  const lines = prompt.split(/\n/);
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!headerRx.test(line)) continue;
    const inline = clean(line.replace(headerRx, "").replace(/^[\s:：\-–—]+/, ""));
    if (inline) inline.split(/[,;•·]|\s\|\s/).map(clean).filter(Boolean).forEach((x) => out.push(x));
    for (let j = i + 1; j < lines.length; j++) {
      const l = clean(lines[j]!);
      if (!l) {
        if (out.length) break;
        continue;
      }
      if (HEADER_ANY.test(l)) break;
      const item = clean(l.replace(/^[-–—•*]+\s*/, "").replace(/^\d+[.)]\s*/, ""));
      if (item.length > 1) out.push(item);
    }
    break;
  }
  return Array.from(new Set(out.filter((x) => x.length > 1 && x.length < 140)));
}

const PRICE_RX = /R\$\s?(\d{1,3}(?:\.\d{3})*(?:,\d{2})?|\d+(?:[.,]\d{1,2})?)/i;

function toNumber(raw: string): number | null {
  const n = Number(raw.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Serviços com nome, preço e descrição preservados exatamente como informados. */
export function parseServiceFacts(prompt: string): ServiceFact[] {
  const raws = [
    ...readBlock(prompt, /^[^\n]{0,30}\b(servi[çc]os?|card[áa]pio|procedimentos?)\b[^\n]{0,20}:/i),
    ...readBlock(prompt, /^[^\n]{0,30}\b(pre[çc]os?|valores|tabela de pre[çc]os)\b[^\n]{0,20}:/i),
  ];
  const seen = new Map<string, ServiceFact>();
  for (const raw of raws) {
    const priceHit = raw.match(PRICE_RX);
    let name = raw;
    let description: string | null = null;
    if (priceHit) {
      name = clean(raw.slice(0, priceHit.index ?? 0).replace(/[\s—–\-:|(]+$/, ""));
      const tail = clean(raw.slice((priceHit.index ?? 0) + priceHit[0].length).replace(/^[\s)\-–—:|]+/, ""));
      if (tail.length > 8) description = tail;
    }
    const dash = name.match(/^(.{2,60}?)\s+[—–]\s+(.{6,110})$/);
    if (dash && !priceHit) {
      name = clean(dash[1]!);
      description = clean(dash[2]!);
    }
    name = clean(name.replace(/[.;,]+$/, ""));
    if (name.length < 2 || name.length > 70) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.set(key, {
      name,
      price: priceHit ? `R$ ${priceHit[1]!.replace(/^(\d+)$/, "$1")}` : null,
      priceValue: priceHit ? toNumber(priceHit[1]!) : null,
      description,
      raw: clean(raw),
    });
  }
  return Array.from(seen.values()).slice(0, 14);
}

/** Horários exatamente como informados (uma linha por regra). */
export function parseHours(prompt: string): string[] {
  const block = readBlock(prompt, /^[^\n]{0,30}\b(hor[áa]rios?|funcionamento|atendimento)\b[^\n]{0,20}:/i);
  const inline = (prompt.match(
    /\b(?:segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo)[^\n.]{0,60}?\d{1,2}[h:]\d{0,2}[^\n.]{0,40}/gi,
  ) ?? []).map(clean);
  const all = [...block, ...inline].filter((l) => /\d/.test(l) || /fechad/i.test(l));
  return Array.from(new Set(all.map((x) => clean(x.replace(/[.;]+$/, ""))))).slice(0, 8);
}

/** Endereço em linhas, preservando a grafia. */
export function parseAddress(prompt: string): string[] {
  const block = readBlock(prompt, /^[^\n]{0,20}\b(endere[çc]o|localiza[çc][ãa]o)\b[^\n]{0,20}:/i);
  if (block.length) return block.slice(0, 3);
  const street = prompt.match(/\b(?:rua|avenida|av\.|travessa|alameda|estrada)\s[^\n.]{4,90}/i)?.[0];
  return street ? [clean(street)] : [];
}

export function parseTeam(prompt: string): string[] {
  const block = readBlock(prompt, /^[^\n]{0,20}\b(equipe|time|profissionais|barbeiros?|m[ée]dicos?)\b[^\n]{0,20}:/i);
  return block
    .filter((x) => /^[A-ZÀ-Ý]/.test(x) && x.length < 70 && !/n[ãa]o (?:temos|informad)/i.test(x))
    .slice(0, 8);
}

export function parseTestimonials(prompt: string): TestimonialFact[] {
  const block = readBlock(prompt, /^[^\n]{0,20}\b(depoimentos?|avalia[çc][õo]es|clientes dizem)\b[^\n]{0,20}:/i);
  const out: TestimonialFact[] = [];
  for (const line of block) {
    const m = line.match(/^["“'](.+?)["”']\s*[—–\-]\s*(.{2,40})$/) || line.match(/^(.{12,200})\s+[—–\-]\s+([A-ZÀ-Ý][^\n]{1,40})$/);
    if (m) out.push({ quote: clean(m[1]!), author: clean(m[2]!) });
  }
  return out.slice(0, 6);
}

export function parseProcess(prompt: string): string[] {
  return readBlock(prompt, /^[^\n]{0,20}\b(processo|etapas|como funciona|passo a passo)\b[^\n]{0,20}:/i).slice(0, 6);
}

/** Número brasileiro só com dígitos, pronto para wa.me. */
export function waDigits(raw: string): string {
  const d = raw.replace(/\D+/g, "");
  if (!d) return "";
  return d.startsWith("55") ? d : `55${d}`;
}

export function prettyPhone(digitsOnly: string): string {
  const d = digitsOnly.replace(/^55/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return digitsOnly;
}
