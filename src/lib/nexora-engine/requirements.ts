/**
 * REQUIREMENTS CONTRACT — o que o USUÁRIO pediu (lei) separado do que a IA pode criar.
 *
 * Este módulo é a ÚNICA fonte de verdade sobre o pedido. Ele lê texto livre
 * (uma frase ou um briefing gigante) e produz requisitos estruturados.
 * Nada aqui é inventado: o que não estiver no texto fica ausente.
 */

export type RequiredService = { name: string; price: string | null };

export type UserRequirements = {
  version: "NGE_REQ_V1";
  brandName: string | null;
  location: string | null;
  services: RequiredService[];
  products: string[];
  contacts: { whatsapp?: string; phone?: string; email?: string; instagram?: string };
  links: string[];
  /** Seções explicitamente pedidas (prioridade máxima, nunca removíveis). */
  requestedSections: string[];
  /** Seções explicitamente recusadas. */
  forbiddenSections: string[];
  /** Textos literais fornecidos pelo usuário — usados exatamente assim. */
  explicit: {
    heroTitle?: string;
    heroSubtitle?: string;
    ctaPrimary?: string;
    ctaSecondary?: string;
    slogan?: string;
  };
  colors: string[];
  fonts: string[];
  goal: string | null;
  /** Canal natural da ação principal, derivado do que o usuário informou. */
  ctaChannel: "whatsapp" | "phone" | "email" | "link" | "anchor";
  /** Strings literais que PRECISAM sobreviver até o HTML final. */
  mustContain: string[];
};

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const strip = (s: string) =>
  clean(
    s
      .replace(/^[\s:•\-–—*"“”']+/, "")
      .replace(/["“”']+$/, "")
      .replace(/[.;,]+$/, ""),
  );

/** Trechos que são instrução para a IA, não conteúdo do site. */
const INSTRUCTION_RX =
  /^(?:n[ãa]o |nunca |evite |crie |utilize |use |priorize |inclua |adicione |estruture |mantenha |escreva |fa[çc]a |o site deve|o resultado)/i;

export const SECTION_KEYS = [
  "hero",
  "services",
  "pricing",
  "gallery",
  "testimonials",
  "team",
  "faq",
  "about",
  "process",
  "location",
  "contact",
  "benefits",
  "portfolio",
  "cta",
  "blog",
  "menu",
] as const;

const SECTION_RX: Array<[string, RegExp]> = [
  ["gallery", /\bgaleria|portf[óo]lio|fotos d[eoa]|galer[íi]a\b/i],
  ["testimonials", /\bdepoiment|avalia[çc][õo]?[eã]?[so]?\b|\breviews?\b|prova social/i],
  ["pricing", /\bpre[çc]os?\b|\bvalores\b|\bplanos\b|tabela de pre[çc]o/i],
  ["team", /\bequipe\b|\btime\b|nossos profissionais|quem somos.*equipe/i],
  ["faq", /\bfaq\b|d[úu]vidas frequentes|perguntas frequentes/i],
  ["services", /\bservi[çc]os?\b|\bcard[áa]pio\b|\bmenu\b|procedimentos|o que (?:eu )?fa[çc]o/i],
  ["contact", /\bcontato\b|fale conosco|formul[áa]rio|entre em contato/i],
  [
    "location",
    /\bendere[çc]o\b|\bmapa\b|localiza[çc][ãa]o|onde (?:estamos|fica)|como chegar|hor[áa]rio de (?:atendimento|funcionamento)/i,
  ],
  [
    "about",
    /\bsobre n[óo]s\b|sobre a empresa|sobre mim|nossa hist[óo]ria|nossa cozinha|quem somos|(?:^|[\n,;:•\-])\s*sobre\b/i,
  ],
  ["process", /como funciona|\bprocesso\b|\betapas\b|passo a passo/i],
  ["benefits", /\bdiferenciais?\b|\bvantagens\b|por que escolher|benef[íi]cios/i],
  ["blog", /\bblog\b|\bartigos\b|not[íi]cias/i],
  ["hero", /\bhero\b|banner principal|topo do site|se[çc][ãa]o inicial/i],
  ["cta", /\bcta\b|chamada para a[çc][ãa]o|call to action/i],
];

const NEGATION_RX =
  /\b(?:n[ãa]o (?:quero|coloque|crie|use|inclua|fa[çc]a)|sem)\s+(?:uma?\s+|a\s+|o\s+)?([a-zà-ÿ ]{3,28})/gi;

const COLOR_WORDS =
  /\b(vermelh\w*|laranja|amarel\w*|dourad\w*|verde|azul|ciano|turquesa|roxo|violeta|rosa|magenta|marrom|terracota|creme|bege|preto|branco|cinza|grafite|navy|gold|teal|purple|pink|green|blue|red|black|white)\b/gi;

const FONT_NAMES = [
  "Inter",
  "Poppins",
  "Montserrat",
  "Roboto",
  "Lato",
  "Open Sans",
  "Raleway",
  "Nunito",
  "Playfair Display",
  "Merriweather",
  "Lora",
  "Cormorant",
  "Cormorant Garamond",
  "Libre Baskerville",
  "Space Grotesk",
  "DM Sans",
  "DM Serif Display",
  "Work Sans",
  "Manrope",
  "Outfit",
  "Sora",
  "Syne",
  "Figtree",
  "Plus Jakarta Sans",
  "IBM Plex Sans",
  "Archivo",
  "Fraunces",
  "Bricolage Grotesque",
  "Bebas Neue",
  "Oswald",
  "Rubik",
  "Karla",
  "Epilogue",
  "Urbanist",
  "Instrument Serif",
  "Georgia",
];

function digitsOnly(s: string) {
  return s.replace(/\D+/g, "");
}

/** Normaliza telefone brasileiro para uso em wa.me (55 + DDD + número). */
export function waNumber(raw: string): string | null {
  const d = digitsOnly(raw);
  if (d.length < 10) return null;
  if (d.startsWith("55") && d.length >= 12) return d;
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return d;
}

function extractBrand(prompt: string): string | null {
  const patterns: RegExp[] = [
    /\b(?:se chama|chamad[oa]|chamada)\s+["“']?([A-Za-zÀ-ÿ0-9&.\-' ]{2,42})["”']?/i,
    /\bnome (?:do (?:site|neg[óo]cio|projeto|est[úa]dio)|da (?:empresa|marca|loja|barbearia|cl[íi]nica))\s*(?:é|:)?\s*["“']?([A-Za-zÀ-ÿ0-9&.\-' ]{2,42})["”']?/i,
    /\bpara (?:a|o|uma?|um)\s+(?:barbearia|cl[íi]nica|loja|academia|empresa|pizzaria|restaurante|sal[ãa]o|pet ?shop|est[úu]dio|neg[óo]cio de [a-zà-ÿ]+)\s+(?:chamad[oa]\s+)?([A-ZÀ-Ý][A-Za-zÀ-ÿ0-9&.\-' ]{1,40})/,
  ];
  for (const rx of patterns) {
    const hit = prompt.match(rx);
    const raw = hit?.[1];
    if (!raw) continue;
    const cut = clean(raw)
      .split(/[.,;:\n]|\s+(?:em|no|na|nos|nas|para|que|com|localizad[oa])\s+/i)[0]!
      .trim()
      .replace(/[.,;:\-]+$/, "");
    if (cut.length >= 2 && !INSTRUCTION_RX.test(cut)) return cut;
  }
  const quoted = prompt.match(/["“']([A-Za-zÀ-ÿ0-9&.\-' ]{2,42})["”']/);
  if (quoted?.[1] && !INSTRUCTION_RX.test(quoted[1])) return clean(quoted[1]);
  return null;
}

/** Telefone/contato nunca é serviço, produto ou diferencial. */
const PHONEISH_RX = /\+?\(?\d{2,3}\)?[\s.-]?\d{4,5}[\s.-]?\d{4}|\d{4}[\s.-]\d{4}/;

function isContactNoise(text: string): boolean {
  if (PHONEISH_RX.test(text)) return true;
  const digits = text.replace(/\D/g, "");
  return digits.length >= 8 && digits.length >= text.replace(/[\s().+\-]/g, "").length * 0.6;
}

function splitList(tail: string): string[] {
  // Um cabeçalho inline termina quando começa uma nova frase de instrução.
  // Ex.: "Serviços: corte, barba. Use preto e dourado" não pode transformar
  // a paleta em oferta comercial.
  const factualTail = tail.split(
    /[.!?]\s+(?=(?:n[ãa]o|nunca|evite|crie|utilize|use|priorize|inclua|adicione|estruture|mantenha|escreva|fa[çc]a|quero|prefiro|o site deve|o resultado)\b)/i,
  )[0] ?? tail;
  return (
    factualTail
      .split(/[,;•·\u2022\n]|\se\s|\s-\s/gi)
      .map(strip)
      // FIDELIDADE: tamanho NUNCA elimina conteúdo do cliente.
      .filter((x) => x.length > 2 && !INSTRUCTION_RX.test(x) && !isContactNoise(x))
  );
}

/**
 * Serviços em TEXTO LIVRE — funciona tanto com "Serviços: corte, barba"
 * quanto com "faço corte, barba e sobrancelha".
 */
function extractServices(prompt: string): RequiredService[] {
  const found: RequiredService[] = [];
  const seen = new Set<string>();

  const push = (name: string, price: string | null) => {
    const n = strip(name);
    if (!n || n.length < 2) return;
    if (isContactNoise(n)) return;
    const key = n.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ name: n, price });
  };

  // 1) Linhas/itens com preço explícito (formato livre: "Corte — R$ 45").
  for (const line of prompt.split(/\n+/)) {
    const m = line.match(
      /^[\s\-–—*\d.)]*([A-Za-zÀ-ÿ][^:\n]{2,60}?)\s*[—–\-:|]?\s*(R\$\s?\d+(?:[.,]\d{1,2})?)/,
    );
    if (m && !INSTRUCTION_RX.test(m[1]!)) push(m[1]!, clean(m[2]!));
  }

  // 2) Cabeçalhos clássicos.
  const headerRx =
    /\b(?:servi[çc]os?|card[áa]pio|menu|procedimentos?|produtos?)\b\s*[:\-–]\s*([^\n]{3,})/gi;
  for (const m of prompt.matchAll(headerRx)) {
    splitList(m[1]!).forEach((item) => {
      const p = item.match(/R\$\s?\d+(?:[.,]\d{1,2})?/);
      push(p ? item.slice(0, item.indexOf(p[0])) : item, p ? clean(p[0]) : null);
    });
  }

  // 3) TEXTO LIVRE: "faço corte, barba e sobrancelha", "trabalhamos com X, Y e Z".
  const freeRx =
    /\b(?:fa[çc]o|fazemos|oferecemos|oferece|trabalho com|trabalhamos com|atendo com|atendemos com|temos|realizo|realizamos|especializad[oa] em)\s+([^.\n!?]{4,220})/gi;
  for (const m of prompt.matchAll(freeRx)) {
    const tail = m[1]!;
    if (INSTRUCTION_RX.test(tail)) continue;
    const items = splitList(tail);
    if (items.length >= 2) items.forEach((i) => push(i, null));
  }

  return found;
}

function extractExplicitTexts(prompt: string): UserRequirements["explicit"] {
  const out: UserRequirements["explicit"] = {};
  const grab = (rx: RegExp): string | undefined => {
    const m = prompt.match(rx);
    const v = m?.[1] ? strip(m[1]) : "";
    // FIDELIDADE: texto explícito do cliente não tem limite de tamanho.
    return v && v.length >= 3 && !INSTRUCTION_RX.test(v) ? v : undefined;
  };
  // Aceita "título: X" e também 'título "X"' na mesma frase (fidelidade literal).
  out.heroTitle =
    grab(/\bt[íi]tulo\s*(?:principal|do hero)?\s*["“']([^"”']{3,})["”']/i) ??
    grab(/\bt[íi]tulo\s*(?:principal|do hero)?\s*[:\n]+\s*([^\n]{4,})/i);
  out.heroSubtitle =
    grab(/\bsubt[íi]tulo\s*["“']([^"”']{3,})["”']/i) ??
    grab(/\bsubt[íi]tulo\s*[:\n]+\s*([^\n]{4,})/i);
  out.ctaPrimary = grab(/\bcta\s*(?:principal|prim[áa]ri[oa])?\s*[:\n]+\s*([^\n]{2,})/i);
  out.ctaSecondary = grab(/\bcta\s*(?:secund[áa]ri[oa])\s*[:\n]+\s*([^\n]{2,})/i);
  out.slogan = grab(/\b(?:slogan|tagline)\s*[:\n]+\s*([^\n]{3,})/i);
  return out;
}

export function extractRequirements(rawPrompt: string): UserRequirements {
  const prompt = rawPrompt ?? "";

  const brandName = extractBrand(prompt);
  const location =
    prompt.match(
      /\b(?:fica em|localizad[oa] (?:em|n[ao])|no bairro (?:de\s+)?|na cidade de|atende em)\s+([A-ZÀ-Ý][A-Za-zÀ-ÿ' ]{2,38})/,
    )?.[1] ??
    prompt.match(/\b(?:em|na cidade de)\s+([A-ZÀ-Ý][A-Za-zÀ-ÿ' ]{2,30})(?=[.,;\n]|$)/)?.[1] ??
    // Endereço nunca engole a frase seguinte do prompt.
    prompt.match(/\bendere[çc]o\s*[:\-]\s*([^\n.;]{4,90})/i)?.[1] ??
    null;

  const services = extractServices(prompt);
  const products = services.length
    ? []
    : splitList(prompt.match(/\bprodutos?\s*[:\-]\s*([^\n]{3,})/i)?.[1] ?? "");

  const contacts: UserRequirements["contacts"] = {};
  const waRaw = prompt.match(/\bwhats?(?:app)?\D{0,14}(\+?\d[\d\s().-]{8,18})/i)?.[1];
  const phoneRaw = prompt.match(
    /\b(?:tel(?:efone)?|fone|celular)\D{0,10}(\+?\d[\d\s().-]{8,18})/i,
  )?.[1];
  const looseNumber =
    !waRaw && !phoneRaw
      ? prompt.match(/(?:^|\s)(\(?\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4})(?:\s|$)/)?.[1]
      : undefined;
  // Pedido "pelo WhatsApp" com só um telefone informado: o mesmo número vira o WhatsApp.
  const waByIntent = !waRaw && phoneRaw && /\bwhats?app\b|\bzap\b/i.test(prompt) ? phoneRaw : null;
  const wa = waRaw ? waNumber(waRaw) : waByIntent ? waNumber(waByIntent) : looseNumber ? waNumber(looseNumber) : null;
  if (wa) contacts.whatsapp = wa;
  if (phoneRaw) contacts.phone = waNumber(phoneRaw) ?? digitsOnly(phoneRaw);
  const email = prompt.match(/[\w.+-]+@[\w-]+\.[\w.]{2,}/)?.[0];
  if (email) contacts.email = email;
  const ig = prompt.match(/@([A-Za-z0-9._]{3,30})/)?.[0];
  if (ig && !email?.includes(ig)) contacts.instagram = ig;

  const links = Array.from(new Set(prompt.match(/https?:\/\/[^\s")>]+/g) ?? []));

  // Seções recusadas primeiro — recusa vence pedido.
  const forbidden = new Set<string>();
  for (const m of prompt.matchAll(NEGATION_RX)) {
    const phrase = m[1] ?? "";
    for (const [key, rx] of SECTION_RX) if (rx.test(phrase)) forbidden.add(key);
  }

  const requested = new Set<string>();
  for (const [key, rx] of SECTION_RX) {
    if (forbidden.has(key)) continue;
    if (rx.test(prompt)) requested.add(key);
  }
  // Depoimento só é seção pedida quando o usuário quer prova social; nunca
  // inventamos conteúdo para ela (a seção nasce vazia/editável se faltar dado).

  const colors = Array.from(
    new Set([
      ...(prompt.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []),
      ...(prompt.match(/\b(?:cor(?:es)?|paleta|tons?)\b[^.\n]{0,160}/gi) ?? []).flatMap(
        (chunk) => chunk.match(COLOR_WORDS) ?? [],
      ),
    ]),
  );

  const fonts = FONT_NAMES.filter((f) =>
    new RegExp(
      `\\b(?:fonte|tipografia|font)\\b[^.\\n]{0,60}\\b${f.replace(/ /g, "\\s+")}\\b`,
      "i",
    ).test(prompt),
  );

  const goal =
    prompt.match(/\b(?:objetivo(?: principal)?(?: do site)?)\s*(?:é|:)?\s*([^.\n]{6,160})/i)?.[1] ??
    prompt.match(/\b(?:quero|preciso de)\s+([^.\n]{6,160})/i)?.[1] ??
    null;

  const explicit = extractExplicitTexts(prompt);

  const ctaChannel: UserRequirements["ctaChannel"] = contacts.whatsapp
    ? "whatsapp"
    : contacts.phone
      ? "phone"
      : links.length
        ? "link"
        : contacts.email
          ? "email"
          : "anchor";

  const mustContain = Array.from(
    new Set(
      [
        brandName,
        explicit.heroTitle,
        explicit.ctaPrimary,
        ...services.map((s) => s.name),
        ...services.map((s) => s.price).filter(Boolean),
      ].filter((x): x is string => Boolean(x && x.trim().length > 1)),
    ),
  );

  return {
    version: "NGE_REQ_V1",
    brandName,
    location: location ? clean(location) : null,
    services,
    products,
    contacts,
    links,
    requestedSections: Array.from(requested),
    forbiddenSections: Array.from(forbidden),
    explicit,
    colors,
    fonts,
    goal: goal ? clean(goal) : null,
    ctaChannel,
    mustContain,
  };
}

/** Destino real do CTA principal — nunca /signup ou /login genéricos. */
export function primaryCtaHref(req: UserRequirements, contextMessage?: string): string {
  if (req.contacts.whatsapp) {
    const text =
      contextMessage ??
      (req.brandName ? `Olá! Vim pelo site da ${req.brandName}.` : "Olá! Vim pelo site.");
    return `https://wa.me/${req.contacts.whatsapp}?text=${encodeURIComponent(text)}`;
  }
  if (req.links.length) return req.links[0]!;
  if (req.contacts.phone) return `tel:+${req.contacts.phone}`;
  if (req.contacts.email) return `mailto:${req.contacts.email}`;
  return "#contato";
}

/** Bloco de LEI para a diretiva do gerador: o que não pode ser alterado. */
export function requirementsDirective(req: UserRequirements): string {
  const lines: string[] = [];
  if (req.brandName)
    lines.push(
      `- Nome do negócio (use EXATAMENTE assim, em header, hero, footer, <title> e meta): ${req.brandName}`,
    );
  if (req.location) lines.push(`- Localização informada: ${req.location}`);
  if (req.services.length)
    lines.push(
      `- Serviços/itens informados (nomes e preços intocáveis): ${req.services
        .map((s) => (s.price ? `${s.name} (${s.price})` : s.name))
        .join(" | ")}`,
    );
  if (req.contacts.whatsapp)
    lines.push(
      `- WhatsApp: ${req.contacts.whatsapp} → todo botão de ação usa https://wa.me/${req.contacts.whatsapp}`,
    );
  if (req.contacts.phone) lines.push(`- Telefone: ${req.contacts.phone}`);
  if (req.contacts.email) lines.push(`- E-mail: ${req.contacts.email}`);
  if (req.contacts.instagram) lines.push(`- Instagram: ${req.contacts.instagram}`);
  if (req.links.length)
    lines.push(`- Links informados (use como href reais): ${req.links.join(" | ")}`);
  if (req.explicit.heroTitle)
    lines.push(`- H1 do hero (literal, sem reescrever): ${req.explicit.heroTitle}`);
  if (req.explicit.heroSubtitle)
    lines.push(`- Subtítulo do hero (literal): ${req.explicit.heroSubtitle}`);
  if (req.explicit.ctaPrimary)
    lines.push(`- Texto do botão principal (literal): ${req.explicit.ctaPrimary}`);
  if (req.explicit.ctaSecondary)
    lines.push(`- Texto do botão secundário (literal): ${req.explicit.ctaSecondary}`);
  if (req.explicit.slogan) lines.push(`- Slogan (literal): ${req.explicit.slogan}`);
  if (req.colors.length)
    lines.push(`- Cores pedidas (a paleta nasce delas): ${req.colors.join(", ")}`);
  if (req.fonts.length)
    lines.push(`- Fonte pedida (obrigatória, carregue no <head>): ${req.fonts.join(", ")}`);
  if (req.requestedSections.length)
    lines.push(`- Seções OBRIGATÓRIAS pedidas pelo usuário: ${req.requestedSections.join(", ")}`);
  if (req.forbiddenSections.length)
    lines.push(`- Seções PROIBIDAS (o usuário recusou): ${req.forbiddenSections.join(", ")}`);
  if (req.goal) lines.push(`- Objetivo declarado: ${req.goal}`);
  lines.push(
    `- CTA principal aponta para: ${primaryCtaHref(req)} (proibido /signup, /login ou href="#" quando existe destino real)`,
  );

  return `## CONTRATO DO USUÁRIO — LEI ABSOLUTA (NÃO ALTERE, NÃO "MELHORE", NÃO SUBSTITUA)
${lines.join("\n")}

REGRAS DO CONTRATO:
1. Nenhuma informação acima pode ser reescrita, traduzida, resumida ou trocada por sinônimo.
2. Toda seção obrigatória precisa existir no HTML final, com conteúdo real.
3. É proibido inventar depoimento, número, estatística, prêmio, cliente, parceiro, selo ou certificação que não esteja acima.
4. Onde faltar um dado real, escreva conteúdo útil sem inventar fato — ou deixe o campo claramente editável.`;
}
