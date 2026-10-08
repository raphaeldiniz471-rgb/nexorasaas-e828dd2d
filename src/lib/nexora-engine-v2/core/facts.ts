/**
 * FACTS EXTRACTOR — leitura ESTRUTURADA do briefing.
 *
 * Serviços, preços, endereço, horários, equipe e depoimentos deixam de ser
 * texto solto e passam a existir como dado. Nada aqui inventa informação:
 * o que não estiver escrito no pedido simplesmente não é retornado.
 */
import type { ServiceFact, TestimonialFact } from "./types";
import { parsePromptSections } from "./facts-rich";

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

const HEADER_ANY =
  /^\s*(servi[çc]os?|card[áa]pio|produtos?|pre[çc]os?|valores|hor[áa]rios?|funcionamento|endere[çc]o|localiza[çc][ãa]o|whats?app|telefone|contatos?|diferenciais?|diferencial|p[úu]blico|objetivo|posicionamento|equipe|time|profissionais|depoimentos?|processo|etapas|experi[êe]ncia|tom|refer[êe]ncias?)\b[^\n]{0,24}:\s*/i;

/** Linha puramente decorativa (━━━, ---, ===). */
const DECOR = /^[\s━─═\-=*_·•]+$/;

/** Cabeçalho "solto": uma linha curta, quase sempre em caixa alta. */
const BARE_HEADER = /^[A-ZÀ-Ý0-9][A-ZÀ-Ý0-9\s/&.\-]{2,44}$/;

/**
 * ITEM ≠ ITEM + INSTRUÇÃO. "escada. Quero um site moderno" é UM fato seguido de
 * UMA instrução: a instrução é cortada por CLASSE (frase imperativa/pedido),
 * nunca por exceção pontual. O que sobra é apenas o fato do usuário.
 */
export function stripInstructionTail(raw: string): string {
  const kept: string[] = [];
  for (const part of clean(raw).split(/(?<=[.!?])\s+/)) {
    if (isInstruction(part)) break;
    kept.push(part);
  }
  return clean(kept.join(" ")).replace(/[.;,]+$/, "");
}

/**
 * INSTRUÇÃO ≠ FATO. Frases que orientam a construção do site (imperativos,
 * proibições, pedidos de layout) nunca podem virar serviço, diferencial ou
 * texto publicado.
 */
export function isInstruction(raw: string): boolean {
  const t = clean(raw);
  if (!t) return true;
  if (/[:：]$/.test(t)) return true; // linha de introdução ("A marca se diferencia por:")
  if (
    /^(n[ãa]o|nunca|evite|jamais|crie|criar|use|utilize|apresente|apresentar|escolha|monte|gere|fa[çc]a|construa|inclua|adicione|mostre|priorize|considere|garanta|mantenha|deve|dever[áa]|precisa|quero|prefiro|traga|entregue|explique|transmita|destaque|organize)\b/i.test(
      t,
    )
  )
    return true;
  if (
    /\b(obrigatoriamente|briefing|template|headline|subt[íi]tulo|cta\b|copy\b|layout|paleta|se[çc][ãa]o|composi[çc][ãa]o da p[áa]gina|hero\b|card[s]?\b|invente|gen[ée]ric)/i.test(
      t,
    )
  )
    return true;
  return false;
}

/** Linhas cruas do bloco, na ordem em que foram escritas. */
export function readBlockLines(
  prompt: string,
  headerRx: RegExp,
): { inline: string; lines: string[] } {
  const lines = prompt.split(/\n/).filter((l) => !DECOR.test(l));
  type Cand = { i: number; inline: string; bare: boolean };
  const cands: Cand[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const t = clean(line);
    const asHeader = `${t.replace(/[:：]\s*$/, "")}:`;
    const direct = headerRx.test(line);
    if (!direct && !headerRx.test(asHeader)) continue;
    // cabeçalho solto (linha só com o título, sem dois-pontos) não tem conteúdo inline
    const inline = direct ? clean(line.replace(headerRx, "").replace(/^[\s:：\-–—]+/, "")) : "";
    const standalone =
      !/^[-–—•*\d]/.test(t) && t.length <= 46 && t.replace(/[:：]$/, "").split(/\s+/).length <= 4;
    cands.push({ i, inline, bare: !inline && standalone });
  }
  const chosen =
    cands.find((c) => c.bare) ??
    cands.find((c) => c.inline && !isInstruction(c.inline)) ??
    cands[0];
  if (!chosen) {
    // prompt em parágrafo único: "… Serviços: a, b, c. Diferenciais: …"
    const kw = headerRx.source.match(/\(([^()]+)\)/)?.[1];
    if (kw) {
      const m = prompt.match(new RegExp(`\\b(?:${kw})\\s*[:：]\\s*([^\\n]*)`, "i"));
      if (m?.[1]) {
        const cut = m[1].split(/(?=\b[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s]{2,20}\s*[:：])/)[0]!;
        return { inline: clean(cut.replace(/[.;]\s*$/, "")), lines: [] };
      }
    }
    return { inline: "", lines: [] };
  }

  const out: string[] = [];
  for (let j = chosen.i + 1; j < lines.length; j++) {
    const l = clean(lines[j]!);
    if (!l) continue;
    if (HEADER_ANY.test(l) || (BARE_HEADER.test(l) && !/\d/.test(l))) break;
    out.push(
      clean(
        l
          .replace(/^[-–—•*]+\s*/, "")
          .replace(/^\d+[.)]\s*/, "")
          .replace(/[;.]+$/, ""),
      ),
    );
  }
  return { inline: chosen.inline, lines: out };
}

/** Lê um bloco: conteúdo inline após o cabeçalho + linhas seguintes até o próximo cabeçalho. */
export function readBlock(prompt: string, headerRx: RegExp): string[] {
  const { inline, lines } = readBlockLines(prompt, headerRx);
  const out: string[] = [];
  if (inline && !isInstruction(inline))
    inline
      .split(/[,;•·]|\s\|\s/)
      .map(stripInstructionTail)
      .filter(Boolean)
      .forEach((x) => out.push(x));
  lines.forEach((l) => out.push(l));
  return Array.from(new Set(out.filter((x) => x.length > 1 && !isInstruction(x))));
}

const PRICE_RX = /R\$\s?(\d{1,3}(?:\.\d{3})*(?:,\d{2})?|\d+(?:[.,]\d{1,2})?)/i;

function toNumber(raw: string): number | null {
  const n = Number(raw.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Serviços com nome, preço e descrição preservados exatamente como informados. */
export function parseServiceFacts(prompt: string): ServiceFact[] {
  const blocks = [
    readBlockLines(
      prompt,
      /^[^\n]{0,30}\b(servi[çc]os?|card[áa]pio|procedimentos?)\b[^\n]{0,20}:/i,
    ),
    readBlockLines(prompt, /^[^\n]{0,30}\b(pre[çc]os?|valores|tabela de pre[çc]os)\b[^\n]{0,20}:/i),
  ];
  const raws: string[] = [];
  blocks.forEach((blk, idx) => {
    const priced = raws.some((r) => PRICE_RX.test(r));
    // o bloco de preços só complementa: se os serviços já vieram com valor, não repete
    if (idx === 1 && priced) return;
    if (blk.inline && !isInstruction(blk.inline))
      blk.inline
        .split(/[,;•·]|\s\|\s/)
        .map(stripInstructionTail)
        .filter(Boolean)
        .forEach((x) => raws.push(x));
    const rawBody = blk.lines.filter(
      (l) => l.length > 1 && !isInstruction(l) && !BARE_HEADER.test(l),
    );
    // preço solto numa linha pertence ao serviço da linha anterior (nunca vira card sem nome)
    const body: string[] = [];
    for (const line of rawBody) {
      const onlyPrice =
        PRICE_RX.test(line) &&
        clean(line.replace(PRICE_RX, "").replace(/^[\s\-–—:|)]+|[\s\-–—:|(]+$/g, "")).length < 2;
      const prev = body[body.length - 1];
      if (onlyPrice && prev && !PRICE_RX.test(prev))
        body[body.length - 1] = `${prev} — ${clean(line)}`;
      else body.push(line);
    }
    const structured = body.some((l) => PRICE_RX.test(l) || /\s[—–]\s/.test(l));
    for (let i = 0; i < body.length; i++) {
      const line = body[i]!;
      if (structured && !PRICE_RX.test(line) && !/\s[—–]\s/.test(line)) continue;
      if (!structured && idx === 1) continue; // lista de preços sem preço não é serviço
      const next = body[i + 1];
      // descrição na linha seguinte (sem preço e sem travessão) pertence a este serviço
      const desc =
        structured && next && !PRICE_RX.test(next) && !/\s[—–]\s/.test(next) && next.length > 12
          ? next
          : null;
      raws.push(desc ? `${line} — ${desc}` : line);
      if (desc) i++;
    }
  });

  const seen = new Map<string, ServiceFact>();
  for (const raw of raws) {
    const priceHit = raw.match(PRICE_RX);
    let name = raw;
    let description: string | null = null;
    if (priceHit) {
      name = clean(raw.slice(0, priceHit.index ?? 0).replace(/[\s—–\-:|(]+$/, ""));
      const tail = clean(
        raw.slice((priceHit.index ?? 0) + priceHit[0].length).replace(/^[\s)\-–—:|]+/, ""),
      );
      if (tail.length > 8) description = tail;
    }
    const dash = name.match(/^(.{2,60}?)\s+[—–]\s+(.{6,110})$/);
    if (dash && !priceHit) {
      name = clean(dash[1]!);
      description = clean(dash[2]!);
    }
    name = clean(name.replace(/[.;,]+$/, ""));
    if (name.length < 2 || name.length > 70 || isInstruction(name)) continue;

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
  return Array.from(seen.values());
}

/** Horários exatamente como informados (uma linha por regra). */
export function parseHours(prompt: string): string[] {
  const block = readBlock(
    prompt,
    /^[^\n]{0,30}\b(hor[áa]rios?|funcionamento|atendimento)\b[^\n]{0,20}:/i,
  );
  const inline = (
    prompt.match(
      /\b(?:segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo)[^\n.]{0,60}?\d{1,2}[h:]\d{0,2}[^\n.]{0,40}/gi,
    ) ?? []
  ).map(clean);
  const all = [...block, ...inline].filter((l) => /\d/.test(l) || /fechad/i.test(l));
  return Array.from(new Set(all.map((x) => clean(x.replace(/[.;]+$/, "")))));
}

/** Endereço em linhas, preservando a grafia (vírgulas fazem parte do endereço). */
export function parseAddress(prompt: string): string[] {
  const { inline, lines } = readBlockLines(
    prompt,
    /^[^\n]{0,20}\b(endere[çc]o|localiza[çc][ãa]o)\b[^\n]{0,20}:/i,
  );
  // O endereço termina no fim da frase: o resto do prompt não faz parte dele.
  const firstSentence = (x: string) => clean(x).split(/(?<=\.)\s+(?=[A-ZÀ-Ý])|\s*[;|]\s*/)[0] ?? "";
  const out = [inline, ...lines]
    .map((x) => firstSentence(x).replace(/[.;,\s]+$/, ""))
    .filter((x) => x.length > 3)
    // Instruções do pedido nunca viram endereço ("Criar…", "Espaço para…", "Não inventar…").
    .filter((x) => !/^(criar|crie|espa[çc]o\s+para|n[ãa]o\s|bot[ãa]o|incluir|inclua|adicionar|adicione|colocar|coloque|deixar|mostrar|usar|com:)/i.test(x) && !/\binventar\b|\bespa[çc]o para\b/i.test(x));
  if (out.length) return Array.from(new Set(out));
  const street = prompt.match(
    /\b(?:rua|avenida|av\.|travessa|alameda|estrada)\s[^\n.]{4,90}/i,
  )?.[0];
  return street ? [clean(street)] : [];
}

export function parseTeam(prompt: string): string[] {
  const rich = parsePromptSections(prompt).find((section) => section.key === "chef")?.lines ?? [];
  const block = rich.length
    ? rich
    : readBlock(
        prompt,
        /^[^\n]{0,20}\b(equipe|time|profissionais|barbeiros?|m[ée]dicos?)\b[^\n]{0,20}:/i,
      );
  const members: string[] = [];
  for (let i = 0; i < block.length; i++) {
    const name = block[i]!;
    if (!/^[A-ZÀ-Ý][A-Za-zÀ-ÿ'’-]+(?:\s+[A-ZÀ-Ý][A-Za-zÀ-ÿ'’-]+){1,4}$/.test(name)) continue;
    if (/n[ãa]o (?:temos|informad)/i.test(name)) continue;
    const role = block[i + 1];
    members.push(
      role && !/^[A-ZÀ-Ý][A-Za-zÀ-ÿ'’-]+(?:\s+[A-ZÀ-Ý][A-Za-zÀ-ÿ'’-]+){1,4}$/.test(role)
        ? `${name} — ${role}`
        : name,
    );
  }
  return members;
}

export function parseTestimonials(prompt: string): TestimonialFact[] {
  const block = readBlock(
    prompt,
    /^[^\n]{0,20}\b(depoimentos?|avalia[çc][õo]es|clientes dizem)\b[^\n]{0,20}:/i,
  );
  const out: TestimonialFact[] = [];
  for (let i = 0; i < block.length; i++) {
    const line = block[i]!;
    const m =
      line.match(/^["“'](.+?)["”']\s*[—–\-]\s*(.{2,40})$/) ||
      line.match(/^(.{12,200})\s+[—–\-]\s+([A-ZÀ-Ý][^\n]{1,40})$/);
    if (m) {
      out.push({ quote: clean(m[1]!), author: clean(m[2]!) });
      continue;
    }
    const quote = line.match(/^["“'](.+?)["”']$/)?.[1];
    const author = block[i + 1];
    if (
      quote &&
      author &&
      /^[A-ZÀ-Ý][A-Za-zÀ-ÿ.'’-]+(?:\s+[A-ZÀ-Ý][A-Za-zÀ-ÿ.'’-]+){0,4}$/.test(author)
    ) {
      out.push({ quote: clean(quote), author: clean(author) });
      i += 1;
    }
  }
  return out;
}

export function parseProcess(prompt: string): string[] {
  const block = readBlock(
    prompt,
    /^[^\n]{0,20}\b(processo|etapas|como funciona|passo a passo|experi[êe]ncia|jornada)\b[^\n]{0,20}:/i,
  ).filter((x) => x.length > 2);
  const steps: string[] = [];
  for (let i = 0; i < block.length; i++) {
    const line = block[i]!;
    const numbered = line.match(/^\d{1,2}\s*[—–.-]\s*(.+)$/);
    if (!numbered) continue;
    const detail = block[i + 1] && !/^\d{1,2}\s*[—–.-]/.test(block[i + 1]!) ? block[++i]! : "";
    steps.push([numbered[1], detail].filter(Boolean).join(" — "));
  }
  return steps.length ? steps : block.filter((x) => x.length > 8);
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

/**
 * RUÍDO DE CONTATO ≠ OFERTA. Telefone, WhatsApp, e-mail, link ou @perfil
 * jamais podem virar serviço, produto, diferencial ou título de card.
 */
const PHONEISH = /(\+?\d[\d\s().-]{7,})/;
export function isContactNoise(raw: string): boolean {
  const t = clean(raw);
  if (!t) return true;
  if (PHONEISH.test(t) && t.replace(/[^\d]/g, "").length >= 8) return true;
  if (/@[\w.-]+|https?:\/\/|wa\.me|whats?app|\btelefone\b|\bfone\b/i.test(t)) return true;
  return false;
}

/** Endereço real precisa de logradouro, número ou cidade — nunca um slogan. */
export function looksLikeAddress(raw: string): boolean {
  const t = clean(raw);
  if (!t || isContactNoise(t)) return false;
  if (/^["“']/.test(t)) return false;
  if (
    /\b(rua|r\.|avenida|av\.|travessa|alameda|estrada|rodovia|pra[çc]a|bairro|cep|n[ºo°]|andar|sala|loja|shopping)\b/i.test(
      t,
    )
  )
    return true;
  return /\d{2,}/.test(t) && /,/.test(t);
}
