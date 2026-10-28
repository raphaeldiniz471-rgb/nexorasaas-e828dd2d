/**
 * ETAPA 1 — BRIEFING INTELLIGENCE.
 * Interpretação estruturada do pedido. Separa FACTS_PROVIDED / INFERRED / MISSING.
 * Nenhuma inferência vira fato.
 */
import type { Briefing, Fact, ServiceFact } from "./types";
import {
  isContactNoise,
  isInstruction,
  looksLikeAddress,
  parseAddress,
  parseHours,
  parseProcess,
  parseServiceFacts,
  parseTeam,
  parseTestimonials,
  readBlock,
  waDigits,
} from "./facts";
import {
  parseExplicitCtas,
  parseGalleryRequests,
  parseInteractionRules,
  parseMenuCategories,
  parseNavigation,
  parsePeople,
  parsePromptSections,
  parseReservations,
} from "./facts-rich";

const NICHES: Array<[string, RegExp]> = [
  ["barbearia", /\bbarbearia|barbeiro|barber\b/i],
  ["salao", /\bsal[ãa]o de beleza|cabeleireir|est[ée]tica|manicure|nail\b/i],
  ["clinica", /\bcl[íi]nica|consult[óo]rio|m[ée]dic|odonto|dentist|fisioterap|psic[óo]log/i],
  [
    "restaurante",
    /\brestaurante|pizzaria|hamburgueria|caf[ée]|bistr[ôo]|lanchonete|cardápio|cardapio/i,
  ],
  ["academia", /\bacademia|crossfit|personal trainer|pilates|studio de treino/i],
  ["advocacia", /\badvocacia|advogad|escrit[óo]rio jur[íi]dico|jur[íi]dic/i],
  ["imobiliaria", /\bimobili[áa]ri|corretor de im[óo]veis|im[óo]veis\b/i],
  ["ecommerce", /\bloja|e-?commerce|vender produtos|cat[áa]logo de produtos/i],
  ["saas", /\bsaas|software|plataforma|aplicativo|sistema web/i],
  ["educacao", /\bcurso|escola|treinamento|mentoria|aula/i],
  ["eventos", /\bevento|casamento|buffet|festa|fot[óo]graf/i],
  ["construcao", /\bconstru[çc][ãa]o|reforma|arquitetura|engenharia|marcenaria/i],
  ["automotivo", /\boficina|mec[âa]nic|est[ée]tica automotiva|lava.?r[áa]pido/i],
  ["pet", /\bpet ?shop|veterin[áa]ri|banho e tosa/i],
];

const TONE_RX: Array<[string, RegExp]> = [
  ["sofisticado", /\bsofisticad|elegante|luxo|premium|exclusiv/i],
  ["moderno", /\bmoderno|clean|minimalista|tecnol[óo]gic/i],
  ["acolhedor", /\bacolhedor|humano|pr[óo]xim|familiar|caloroso/i],
  ["ousado", /\bousad|impactante|forte|marcante|urbano/i],
  ["confiavel", /\bconfi[áa]vel|s[ée]rio|profissional|t[ée]cnic/i],
];

const ACTION_RX: Array<[string, RegExp]> = [
  ["agendar", /\bagendar|agendamento|marcar hor[áa]rio|reserva/i],
  ["comprar", /\bcomprar|vender|checkout|carrinho|pagamento/i],
  ["orcamento", /\bor[çc]amento|cota[çc][ãa]o|proposta/i],
  ["contato", /\bcontato|falar com|atendimento|whats/i],
  ["cadastro", /\bcadastr|assinar|criar conta|teste gr[áa]tis/i],
];

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

function evidence(prompt: string, rx: RegExp): string | undefined {
  const sentences = prompt.split(/(?<=[.!?\n])\s+/);
  const hit = sentences.find((s) => rx.test(s));
  return hit ? clean(hit) : undefined;
}

/** "Seções: produtos, depoimentos" declara estrutura, não conteúdo de lista. */
const SECTION_DECLARATION = /^\s*se[çc][õoã]es?\s*:/i;

function listAfter(prompt: string, rx: RegExp): string[] {
  const out: string[] = [];
  // A declaração de seções vira um trecho próprio mesmo dentro de uma linha só.
  for (const line of prompt.split(/\n+|(?=\bse[çc][õoã]es?\s*:)/i)) {
    if (!rx.test(line)) continue;
    if (SECTION_DECLARATION.test(line)) continue;
    if (isInstruction(line)) continue; // "Não apresente ... obrigatoriamente como cards"
    const tail = line.replace(rx, "");
    tail
      .split(/[,;•·\u2022]|\s-\s|\/(?=\s)/)
      // corta quando começa uma nova frase/cabeçalho ("... combo. Diferenciais: ...")
      .map((x) => x.split(/\.\s+(?=[A-ZÀ-Ý])/)[0]!)
      .map((x) => clean(x.replace(/^[:\-–—\s]+/, "").replace(/[.;]+$/, "")))
      // FIDELIDADE: nada do cliente é descartado por tamanho.
      .filter((x) => x.length > 2 && !isInstruction(x))
      .forEach((x) => out.push(x));
  }
  return Array.from(new Set(out));
}

function detectNiche(prompt: string): { niche: string; ev?: string } {
  for (const [niche, rx] of NICHES) if (rx.test(prompt)) return { niche, ev: evidence(prompt, rx) };
  return { niche: "negocio" };
}

/**
 * RAMO REAL DO PEDIDO. O catálogo fixo de nichos nunca cobre todos os negócios
 * ("marmoraria", "serralheria", "confeitaria"). Em vez de cair em "negocio"
 * (que gera copy genérica), lemos o SUBSTANTIVO escrito pelo próprio usuário.
 * Não é invenção: é evidência textual do prompt.
 */
const NOUN_STOP =
  /^(para|minha|meu|nossa|nosso|site|p[áa]gina|landing|projeto|marca|nome|empresa|neg[óo]cio|cliente|moderno|premium|novo|nova)$/i;

function detectBusinessNoun(prompt: string, brand: string | null): { noun: string; ev: string } | null {
  if (brand) {
    const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = prompt.match(new RegExp(`([A-Za-zÀ-ÿ]{4,24})\\s+${escaped}`, "i"));
    if (m?.[1] && !NOUN_STOP.test(m[1])) return { noun: m[1].toLowerCase(), ev: m[0] };
  }
  const m2 = prompt.match(/\b(?:minha|meu|nossa|nosso)\s+([A-Za-zÀ-ÿ]{4,24})\b/i);
  if (m2?.[1] && !NOUN_STOP.test(m2[1])) return { noun: m2[1].toLowerCase(), ev: m2[0] };
  return null;
}

function extractBusinessName(prompt: string): { name: string | null; ev?: string } {
  const explicit =
    prompt.match(
      /\b(?:se chama|chamad[oa]|nome(?:\s+d[aoe]\s+(?:site|neg[óo]cio|projeto|loja|marca|empresa|app|aplicativo|sistema|plataforma))?\s*(?:é|:)?)\s*["“']?([A-Za-zÀ-ÿ0-9&.\-' ]{2,42})["”']?/i,
    ) ||
    // "para a padaria Casa do Sabor", "do salão Bela Arte" — qualquer tipo de
    // negócio em minúsculas seguido do nome próprio do usuário.
    prompt.match(
      /\b(?:para|d[aeo]|sobre)\s+(?:(?:a|o|as|os|meu|minha|meus|minhas|nosso|nossa|um|uma)\s+)?[a-zà-ÿ]{3,22}\s+([A-ZÀ-Ý][A-Za-zÀ-ÿ0-9&.\-' ]{1,40})/,
    ) ||
    // "site para a Casa do Sabor" — nome próprio direto após o artigo.
    prompt.match(
      /\b(?:site|p[áa]gina|landing)\s+(?:para|d[ao])\s+a?o?\s+([A-ZÀ-Ý][A-Za-zÀ-ÿ0-9&.\-' ]{1,40})/,
    ) ||
    // "para a Clínica Vitta", "da Barbearia Norte" — tipo de negócio já capitalizado
    // junto do nome próprio informado pelo usuário.
    prompt.match(
      /\b(?:para|d[aeo]|sobre)\s+(?:a|o|as|os)\s+([A-ZÀ-Ý][A-Za-zÀ-ÿ0-9&.\-']{2,20}(?:\s+[A-ZÀ-Ý][A-Za-zÀ-ÿ0-9&.\-']{1,20}){0,2})/,
    );

  if (explicit?.[1]) {
    // Corta o nome no primeiro delimitador real: pontuação, quebra de frase ou
    // complemento de lugar ("em Copacabana"). Preserva a grafia do usuário.
    const cut = clean(explicit[1])
      .split(/[.,;:\n]|\s+(?:em|no|na|nos|nas|para|que|com|localizad[oa])\s+/i)[0]!
      .trim()
      .replace(/[.,;:\-]+$/, "")
      .replace(/^'+|'+$/g, "").trim();
    if (cut.length >= 2) return { name: cut, ev: clean(explicit[0]) };
  }
  // FIDELIDADE: nome escrito em CAIXA ALTA ("para a BARBEARIA NORTE",
  // "do SaaS FLOWDESK", "estúdio de tatuagem INK NOIR") vem antes de qualquer
  // texto entre aspas — aspas costumam guardar CTA/copy, não a marca.
  const ACTION_WORDS =
    /^(AGENDAR|FALAR|COMPRAR|ASSINAR|CONHECER|QUERO|GARANTIR|VER|SAIBA|CTA|WHATSAPP|HERO|SOBRE|SERVI|GALERIA|DEPOIMENTOS|CONTATO|FAQ|LOCALIZA)/i;
  const caps = prompt.match(
    /\b(?:para|sobre|de|do|da|dos|das)\s+(?:a|o|as|os)?\s*(?:(?![A-ZÀ-Ý]{2,}\b)[A-Za-zÀ-ÿ]{2,24}\s+(?:de\s+)?){0,3}([A-ZÀ-Ý][A-ZÀ-Ý0-9&.'-]{1,}(?:\s+[A-ZÀ-Ý][A-ZÀ-Ý0-9&.'-]+)*)/,
  );
  if (caps?.[1]) {
    const candidate = clean(caps[1]).replace(/[.,;:-]+$/, "");
    if (candidate.length >= 3 && !ACTION_WORDS.test(candidate))
      return { name: candidate, ev: clean(caps[0]) };
  }
  // Marca em CAIXA ALTA na primeira frase, sem preposição ("Loja online LOJA VERTA de tênis").
  const firstSentence = prompt.split(/(?<=[.!?\n])\s+/)[0] ?? prompt;
  const bare = firstSentence.match(
    /\b([A-ZÀ-Ý][A-ZÀ-Ý0-9&.'-]{2,}(?:\s+[A-ZÀ-Ý][A-ZÀ-Ý0-9&.'-]+)*)\b/,
  );
  if (bare?.[1]) {
    const candidate = clean(bare[1]).replace(/[.,;:-]+$/, "");
    if (candidate.length >= 4 && !ACTION_WORDS.test(candidate))
      return { name: candidate, ev: clean(firstSentence) };
  }
  const quoted = prompt.match(/["“']([A-Za-zÀ-ÿ0-9&.\-' ]{2,42})["”']/);
  if (quoted?.[1]) return { name: clean(quoted[1]), ev: clean(quoted[0]) };
  return { name: null };
}

function digits(s: string) {
  return s.replace(/\D+/g, "");
}

export function buildBriefing(
  rawPrompt: string,
  opts?: { projectName?: string; sessionContext?: string },
): Briefing {
  const prompt = `${rawPrompt}\n${opts?.sessionContext ?? ""}`;
  const provided: Fact[] = [];
  const inferred: Fact[] = [];
  const missing: string[] = [];

  const push = (
    arr: Fact[],
    key: string,
    value: string | null | undefined,
    origin: Fact["origin"],
    ev?: string,
  ) => {
    if (value) arr.push({ key, value, origin, evidence: ev });
  };

  const nameHit = extractBusinessName(rawPrompt);
  const businessName = nameHit.name ?? null;
  if (businessName) push(provided, "businessName", businessName, "provided", nameHit.ev);
  else missing.push("businessName");

  const nicheHit = (() => {
    const hit = detectNiche(prompt);
    if (hit.niche !== "negocio") return hit;
    const noun = detectBusinessNoun(prompt, businessName);
    return noun ? { niche: noun.noun, ev: clean(noun.ev) } : hit;
  })();
  push(
    nicheHit.ev ? provided : inferred,
    "niche",
    nicheHit.niche,
    nicheHit.ev ? "provided" : "inferred",
    nicheHit.ev,
  );

  const subniche =
    prompt.match(
      /\b(?:especializad[oa] em|focad[oa] em|voltad[oa] para)\s+([^.,\n]{3,60})/i,
    )?.[1] ?? null;
  if (subniche) push(provided, "subniche", clean(subniche), "provided");

  const location =
    prompt.match(
      /\b(?:em|no bairro|na cidade de|localizad[oa] em)\s+([A-ZÀ-Ý][A-Za-zÀ-ÿ' ]{2,38})/,
    )?.[1] ?? null;
  if (location) push(provided, "location", clean(location), "provided");
  else missing.push("location");

  const audience =
    prompt.match(
      /\b(?:p[úu]blico(?:-alvo)?|clientes?|atende(?:mos)?)\s*(?:é|:|são)?\s*([^.,\n]{4,70})/i,
    )?.[1] ?? null;
  if (audience) push(provided, "audience", clean(audience), "provided");

  // Serviços como DADO ESTRUTURADO (nome + preço + descrição), com fallback
  // para listas inline no meio de um parágrafo.
  const structured = parseServiceFacts(prompt);
  const inlineServices = listAfter(
    prompt,
    /^.*\b(servi[çc]os?|cardápio|cardapio|procedimentos?|planos?|pacotes?)\b[:\-–]?/i,
  );
  const serviceFacts: ServiceFact[] = structured.length
    ? structured
    : inlineServices.map((raw) => {
        // Preserva a recorrência escrita pelo cliente ("R$49/mês", "R$ 99 por mês").
        const p = raw.match(
          /R\$\s?(\d+(?:[.,]\d{1,2})?)\s*(\/\s*m[êe]s|\/\s*ano|por m[êe]s|por ano|mensa(?:l|is))?/i,
        );
        const rawPeriod = p?.[2] ? clean(p[2]).replace(/^\/\s*/, "/") : "";
        const period = rawPeriod ? (rawPeriod.startsWith("/") ? rawPeriod : ` ${rawPeriod}`) : "";
        const name = clean(p ? raw.slice(0, p.index ?? 0).replace(/[\s—–\-:|(]+$/, "") : raw);
        return {
          name,
          price: p ? `R$ ${p[1]}${period}` : null,
          priceValue: p ? Number(p[1]!.replace(",", ".")) : null,
          description: null,
          raw,
        };
      });
  // Último recurso: itens com preço escritos livremente no texto
  // ("Tênis Runner R$399, Tênis Trail R$459") não podem ser perdidos.
  if (!serviceFacts.length) {
    for (const m of prompt.matchAll(
      /([A-ZÀ-Ý][\wÀ-ÿ]*(?:\s+[\wÀ-ÿ]+){0,4}?)\s*[—–\-:]?\s*R\$\s?(\d+(?:[.,]\d{1,2})?)/g,
    )) {
      const name = clean(m[1]!).replace(/^(?:e|com|de|por)\s+/i, "");
      if (!name || isContactNoise(name)) continue;
      serviceFacts.push({
        name,
        price: `R$ ${m[2]}`,
        priceValue: Number(m[2]!.replace(",", ".")),
        description: null,
        raw: clean(m[0]!),
      });
    }
  }
  const cleanServiceFacts = serviceFacts.filter((s) => s.name && !isContactNoise(s.name));
  const services = cleanServiceFacts.map((s) => s.name).filter(Boolean);
  const products = listAfter(prompt, /^.*\b(produtos?|pe[çc]as?|itens?)\b[:\-–]?/i).filter(
    (x) => !isContactNoise(x),
  );
  const differentialsBlock = readBlock(
    prompt,
    /^[^\n]{0,24}\b(diferenciais?|diferencial|vantagens?)\b[^\n]{0,20}:/i,
  );
  const differentials = (
    differentialsBlock.length
      ? differentialsBlock
      : listAfter(prompt, /^.*\b(diferenci(?:al|ais)|vantagens?)\b[:\-–]?/i)
  )
    .map(clean)
    .filter((x, i, arr) => x.length > 3 && arr.indexOf(x) === i && !isContactNoise(x));

  const processSteps = parseProcess(prompt);
  const team = parseTeam(prompt);
  const testimonials = parseTestimonials(prompt);
  if (services.length) push(provided, "services", services.join(", "), "provided");
  else missing.push("services");
  if (differentials.length) push(provided, "differentials", differentials.join(", "), "provided");
  if (cleanServiceFacts.some((s) => s.price))
    push(
      provided,
      "prices",
      cleanServiceFacts
        .filter((s) => s.price)
        .map((s) => `${s.name}=${s.price}`)
        .join(", "),
      "provided",
    );

  const tone = TONE_RX.find(([, rx]) => rx.test(prompt))?.[0] ?? "profissional";
  push(
    TONE_RX.some(([, rx]) => rx.test(prompt)) ? provided : inferred,
    "tone",
    tone,
    TONE_RX.some(([, rx]) => rx.test(prompt)) ? "provided" : "inferred",
  );

  const positioning: Briefing["positioning"] = /\bluxo|luxury|altíssimo padrão/i.test(prompt)
    ? "luxury"
    : /\bpremium|sofisticad|exclusiv|alto padr[ãa]o/i.test(prompt)
      ? "premium"
      : /\bpopular|barato|acess[íi]vel|econ[ôo]mic/i.test(prompt)
        ? "economy"
        : "standard";

  const desiredAction = ACTION_RX.find(([, rx]) => rx.test(prompt))?.[0] ?? "contato";
  push(
    provided,
    "desiredAction",
    desiredAction,
    ACTION_RX.some(([, rx]) => rx.test(prompt)) ? "provided" : "inferred",
  );

  const goal =
    prompt.match(/\b(?:objetivo|quero|preciso|meta)\s*(?:é|:)?\s*([^.\n]{6,120})/i)?.[1] ?? null;
  if (goal) push(provided, "goal", clean(goal), "provided");

  // Remove chaves de pagamento/UUIDs para não confundir fragmentos com telefone.
  const phoneSrc = prompt.replace(/APP_USR-\S+/gi, " ").replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, " ");
  const whatsapp = phoneSrc.match(/\b(?:whats?(?:app)?|zap|wpp)\D{0,12}(\+?\d[\d\s().-]{8,18}\d)/i)?.[1]
    ?? phoneSrc.match(/\b(?:n[uú]mero|contato|cel(?:ular)?)\D{0,10}(\+?\d[\d\s().-]{8,18}\d)/i)?.[1]
    ?? phoneSrc.match(/(?<![\d,.])(?:\+?55\s*)?\(?[1-9]{2}\)?\s*9\s?\d{4}[-.\s]?\d{4}(?![\d,])/)?.[0];
  const phone = phoneSrc.match(/\b(?:tel(?:efone)?|fone)\D{0,10}(\+?\d[\d\s().-]{8,18}\d)/i)?.[1] ?? whatsapp;
  const email = prompt.match(/[\w.+-]+@[\w-]+\.[\w.]{2,}/)?.[0];
  const instagram = prompt.match(/@([A-Za-z0-9._]{3,30})/)?.[0];
  const addressLines = parseAddress(prompt).filter(looksLikeAddress);
  const hoursLines = parseHours(prompt);
  const address = addressLines.length ? addressLines.join(", ") : null;
  const hours = hoursLines.length ? hoursLines.join(" · ") : null;
  const links = Array.from(new Set(prompt.match(/https?:\/\/[^\s")]+/g) ?? []));

  const contacts: Briefing["contacts"] = {};
  if (whatsapp) contacts.whatsapp = waDigits(whatsapp);
  else if (phone && /\bwhats?app\b|\bzap\b/i.test(prompt)) contacts.whatsapp = waDigits(phone);
  if (phone) contacts.phone = waDigits(phone);
  if (email) contacts.email = email;
  if (instagram) contacts.instagram = instagram;
  if (!contacts.whatsapp && !contacts.phone && !contacts.email) missing.push("contact");
  if (!addressLines.length) missing.push("address");
  if (!hoursLines.length) missing.push("hours");
  if (!testimonials.length) missing.push("testimonials");
  if (!cleanServiceFacts.some((s) => s.price)) missing.push("prices");
  if (!team.length) missing.push("team");
  if (!processSteps.length) missing.push("process");

  const constraints = listAfter(prompt, /^.*\b(n[ãa]o (?:use|quero|coloque)|evite|sem\b)/i);
  const visualPreferences = listAfter(
    prompt,
    /^.*\b(cor(?:es)?|paleta|fonte|estilo visual|design)\b[:\-–]?/i,
  );
  const references = Array.from(
    new Set(
      prompt.match(
        /\b(?:como (?:o|a) site d[eo]|inspirad[oa] em|refer[êe]ncia[s]?:?)\s*([^.\n]{3,60})/gi,
      ) ?? [],
    ),
  ).map(clean);
  const promptSections = parsePromptSections(prompt);

  const specificityBase =
    (businessName ? 0.16 : 0) +
    (services.length ? 0.18 : 0) +
    (differentials.length ? 0.12 : 0) +
    (audience ? 0.1 : 0) +
    (goal ? 0.12 : 0) +
    (location ? 0.08 : 0) +
    (Object.keys(contacts).length ? 0.08 : 0) +
    Math.min(0.16, rawPrompt.length / 4000);

  return {
    version: "NGE_BRIEFING_V1",
    rawPrompt,
    businessName,
    niche: nicheHit.niche,
    subniche: subniche ? clean(subniche) : null,
    location: location ? clean(location) : null,
    audience: audience ? clean(audience) : null,
    goal: goal ? clean(goal) : null,
    commercialGoal: desiredAction,
    offer: services[0] ?? products[0] ?? null,
    products,
    services,
    serviceFacts: cleanServiceFacts,
    differentials,
    processSteps,
    team,
    testimonials,
    tone,
    positioning,
    desiredAction,
    contacts,
    address: address ? clean(address) : null,
    addressLines,
    hours: hours ? clean(hours) : null,
    hoursLines,
    links,
    constraints,
    visualPreferences,
    references,
    userIntent: clean(rawPrompt),

    factsProvided: provided,
    factsInferred: inferred,
    factsMissing: Array.from(new Set(missing)),
    specificity: Math.min(1, Number(specificityBase.toFixed(3))),
    menuCategories: parseMenuCategories(prompt),
    people: parsePeople(prompt),
    reservations: parseReservations(prompt),
    explicitCtas: parseExplicitCtas(prompt),
    navigation: parseNavigation(prompt),
    promptSections,
    galleryRequests: parseGalleryRequests(prompt),
    interactionRules: parseInteractionRules(prompt),
  };
}
