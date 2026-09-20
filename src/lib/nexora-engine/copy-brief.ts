/**
 * ETAPA 3 — COPY STRATEGIST.
 * A copy é criativa; os FATOS são intocáveis. Quando o dado não existe no
 * briefing, a frase não é escrita — nunca vira "não informado".
 */
import type { Briefing, CopyBrief, SectionCopy, Strategy } from "./types";
import { pickBySeed } from "./seed";
import { CLICHE_PATTERNS, isPublishable, sanitizeText } from "./sanitizer";
import { extractRequirements } from "./requirements";
import { isContactNoise } from "./facts";

const CONCEPTS = [
  "clareza absoluta sobre a oferta",
  "prova antes da promessa",
  "experiência como argumento",
  "resultado concreto em primeiro plano",
  "confiança construída por transparência",
];

function titleize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const sentence = (value: string): string => {
  const clean = value.trim().replace(/[.!?]+$/, "");
  return clean ? `${titleize(clean)}.` : "";
};

/**
 * Copy da página inteira. Os fatos vêm exclusivamente do briefing; a criação
 * conecta esses fatos ao objetivo comercial sem fabricar atributos do negócio.
 */
export function buildSectionCopy(
  b: Briefing,
  s: Strategy,
  titles: Record<string, string>,
): Record<string, SectionCopy> {
  const category = b.subniche ?? b.niche;
  // Sem nome informado, o texto fala do RAMO escrito pelo usuário com a
  // concordância correta — nunca "de este negocio".
  const noun = category === "negocio" ? "negócio" : category;
  const fem = /a$/i.test(noun);
  const brand = b.businessName?.trim() || `${fem ? "esta" : "este"} ${noun}`;
  // "na Granitos Silva" não existe: com nome próprio a preposição muda.
  const withBrand = b.businessName?.trim()
    ? `com ${b.businessName.trim()}`
    : `${fem ? "nesta" : "neste"} ${noun}`;
  const offerNames = b.serviceFacts
    .map((item) => item.name)
    .filter((n) => Boolean(n) && !isContactNoise(n));
  const offerSummary = offerNames.length
    ? offerNames.length === 1
      ? offerNames[0]!
      : `${offerNames.slice(0, -1).join(", ")} e ${offerNames.at(-1)}`
    : b.products.filter((x) => !isContactNoise(x)).length
      ? b.products.filter((x) => !isContactNoise(x)).join(", ")
      : b.offer && !isContactNoise(b.offer)
        ? b.offer
        : category;
  const rawPlace = b.location ?? b.addressLines[0] ?? "";
  const place = rawPlace && !isContactNoise(rawPlace) && !/^["“']/.test(rawPlace) ? rawPlace : "";
  const action = s.ctaPrimary.toLowerCase();
  const objective = b.goal ? sentence(b.goal) : `${titleize(s.primaryGoal)}.`;
  const differential = b.differentials[0] ? sentence(b.differentials[0]) : "";
  const contactChannel = b.contacts.whatsapp
    ? "pelo WhatsApp"
    : b.contacts.phone
      ? "por telefone"
      : b.contacts.email
        ? "por e-mail"
        : "pelos canais disponíveis";

  const make = (type: string, lead: string, closing = ""): SectionCopy => ({
    title: titles[type] ?? titleize(type),
    lead: sanitizeText(lead, { kind: "body" }) || lead.trim(),
    closing: closing ? sanitizeText(closing, { kind: "body" }) || closing.trim() : "",
  });

  return {
    hero: make("hero", ""),
    highlights: make(
      "highlights",
      `Os pontos centrais de ${brand} para quem procura ${offerSummary}.`,
    ),
    services: make(
      "services",
      `Conheça ${offerSummary} ${withBrand}${place ? `, com atendimento em ${place}` : ""}. Cada opção abaixo ajuda você a entender o que escolher antes de ${action}.`,
      b.serviceFacts.some((item) => item.price)
        ? "Os valores informados ficam visíveis para facilitar sua decisão."
        : `Para confirmar detalhes e disponibilidade, fale ${contactChannel}.`,
    ),
    benefits: make(
      "benefits",
      `O valor de ${brand} aparece nos detalhes que orientam a experiência de quem busca ${offerSummary}.`,
      differential || objective,
    ),
    gallery: make(
      "gallery",
      `Uma visão do universo de ${brand} e da experiência construída em torno de ${offerSummary}.`,
      `Use estas referências para conhecer melhor ${brand} antes de ${action}.`,
    ),
    about: make(
      "about",
      `${brand} apresenta ${offerSummary}${place ? ` em ${place}` : ""}, com uma comunicação alinhada ao objetivo de ${s.primaryGoal}.`,
      differential,
    ),
    process: make(
      "process",
      `Veja como funciona o caminho entre o primeiro contato e ${b.desiredAction === "comprar" ? "a escolha" : "o atendimento"}.`,
      `Quando estiver pronto, você pode ${action} ${contactChannel}.`,
    ),
    testimonials: make(
      "testimonials",
      `Relatos enviados sobre a experiência com ${brand}.`,
      `Essas experiências ajudam a conhecer ${brand} antes de ${action}.`,
    ),
    team: make(
      "team",
      `Conheça as pessoas apresentadas por ${brand} para realizar ${offerSummary}.`,
      `Fale ${contactChannel} para iniciar seu atendimento.`,
    ),
    pricing: make(
      "pricing",
      `Compare os valores informados para ${offerSummary} e escolha a opção adequada ao que você procura.`,
      `Para confirmar disponibilidade, fale ${contactChannel}.`,
    ),
    faq: make(
      "faq",
      `Respostas diretas sobre ${offerSummary}${place ? `, atendimento em ${place}` : ""} e como ${action}.`,
      `Se ainda precisar de ajuda, fale com ${brand} ${contactChannel}.`,
    ),
    location: make(
      "location",
      place
        ? `Encontre ${brand} em ${place} e consulte abaixo as informações fornecidas para sua visita.`
        : `Consulte as informações fornecidas para encontrar ${brand}.`,
      b.hoursLines.length
        ? "Confira o horário informado antes de sair."
        : `Confirme o atendimento ${contactChannel}.`,
    ),
    contact: make(
      "contact",
      `Escolha o canal mais conveniente para falar com ${brand} e ${action}.`,
      place ? `${brand} atende em ${place}.` : "",
    ),
    cta: make(
      "cta",
      `Dê o próximo passo com as informações que você já viu sobre ${brand}.`,
      objective,
    ),
    footer: make("footer", `${brand}${place ? ` em ${place}` : ""}.`),
  };
}

export function buildCopyBrief(b: Briefing, s: Strategy, seed: string): CopyBrief {
  const brand = b.businessName?.trim() || "";
  const req = extractRequirements(b.rawPrompt);
  const concept = pickBySeed(CONCEPTS, `${seed}|concept|${s.primaryGoal}`);
  const offer = b.serviceFacts[0]?.name ?? b.offer ?? b.services[0] ?? null;
  const place = b.location ? ` em ${b.location}` : "";

  // Headline: texto literal do usuário quando existir; senão, fato real.
  const headline =
    req.explicit.heroTitle ??
    (brand
      ? offer
        ? `${titleize(offer)}${place} com o padrão da ${brand}`
        : `${brand}${place}: ${s.valueProposition}`
      : offer
        ? `${titleize(offer)}${place} com padrão consistente do começo ao fim`
        : titleize(s.valueProposition));

  const namedServices = b.serviceFacts.map((x) => x.name.toLowerCase());
  const subLead = titleize(b.differentials[0] ?? s.valueProposition);
  const serviceList =
    namedServices.length > 1
      ? `${namedServices.slice(0, -1).join(", ")} e ${namedServices.at(-1)}`
      : (namedServices[0] ?? "");
  const subServices = serviceList ? `Entre os serviços: ${serviceList}` : "";

  const subClose = b.contacts.whatsapp ? "Agendamento direto pelo WhatsApp." : "";
  // O subtítulo nunca repete o título: quando o mesmo fato alimenta os dois,
  // a segunda linha passa a explicar o serviço/motivo em vez de ecoar a frase.
  const norm = (v: string) =>
    v
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9 ]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const echoesHeadline = (v: string) => {
    const a = norm(v);
    const b2 = norm(headline);
    if (!a || !b2) return false;
    return a === b2 || (a.length > 12 && b2.includes(a)) || (b2.length > 12 && a.includes(b2));
  };
  const subLeadSafe = echoesHeadline(subLead) ? "" : subLead;
  const subheadline =
    req.explicit.heroSubtitle ??
    (sanitizeText(
      [subLeadSafe ? `${subLeadSafe}.` : "", subServices ? `${titleize(subServices)}.` : "", subClose]
        .filter(Boolean)
        .join(" "),
      { kind: "body" },
    ) ||
      (echoesHeadline(s.whyTheyAct) ? s.mainArgument : s.whyTheyAct));

  const priced = b.serviceFacts.filter((x) => x.price);
  const hooks = [
    s.mainArgument,
    namedServices.length
      ? `${titleize(namedServices[0]!)}${namedServices[1] ? ` e ${namedServices[1]}` : ""} com hora marcada`
      : "",
    priced.length
      ? `Valores a partir de ${priced.reduce((a, x) => (x.priceValue! < a.priceValue! ? x : a)).price}`
      : "",
    b.hoursLines.length ? `Atendimento ${b.hoursLines[0]!.toLowerCase()}` : "",
    b.differentials[0] ?? "",
  ]
    .map((h) => sanitizeText(h, { kind: "title" }))
    .filter(Boolean);
  const uniqueHooks = Array.from(new Set(hooks.map((h) => h.trim())));

  // Benefício = fato + consequência concreta para o cliente. Sem molde fixo.
  const benefitDetail = (h: string, i: number): string => {
    const fact = b.serviceFacts[i] ?? b.serviceFacts[0];
    if (b.differentials[i] && b.differentials[i] !== h) return `${titleize(b.differentials[i]!)}.`;
    if (fact?.description) return `${titleize(fact.description)}.`;
    if (fact?.price)
      return `${titleize(fact.name)}: ${fact.price}, valor combinado antes de começar.`;
    if (b.hoursLines.length)
      return `${titleize(h)} — atendimento ${b.hoursLines[0]!.toLowerCase()}.`;
    if (b.location)
      return `${titleize(h)} — atendimento ${b.location ? `em ${b.location}` : "com hora marcada"}.`;
    return `${titleize(h)}.`;
  };
  const benefits = s.benefits
    .map((h, i) => ({
      h,
      p: benefitDetail(h, i),
    }))
    .filter((x) => isPublishable(x.h, { kind: "title" }) && isPublishable(x.p, { kind: "body" }));

  const objections = s.objections.map((q) => ({
    q,
    a:
      b.hoursLines.length && /hor[áa]rio|chego|onde/i.test(q)
        ? `Atendemos ${b.hoursLines.join(" · ")}.`
        : "Combinamos tudo antes de começar: o que será feito, quanto tempo leva e quanto custa.",
  }));

  const sectionTitles: Record<string, string> = {
    hero: headline,
    services: b.products.length && !b.services.length ? "Produtos" : "Serviços e valores",
    benefits: "Por que a diferença aparece",
    gallery: "Trabalhos e ambiente",
    about: brand ? `Sobre a ${brand}` : "Sobre o trabalho",
    process: "Como funciona",
    testimonials: "O que dizem os clientes",
    team: "Quem atende você",
    faq: "Dúvidas frequentes",
    location: "Onde estamos e horários",
    contact: "Fale com a gente",
    // Só a primeira letra desce: nomes próprios (WhatsApp, Instagram) ficam certos.
    cta: `Pronto para ${s.ctaPrimary.charAt(0).toLowerCase()}${s.ctaPrimary.slice(1)}?`,
    pricing: "Valores",
    highlights: "Em resumo",
    // Seções funcionais: título humano, nunca o propósito interno do motor.
    contact_form: "Envie uma mensagem",
    booking: `Agende seu ${b.serviceFacts.length ? "atendimento" : "horário"}`,
    menu: "Cardápio",
    products: "Produtos",
    stats: "Números do trabalho",
  };

  const contentNeeds: Record<string, string[]> = {
    services: b.serviceFacts.length ? ["serviços informados pelo usuário"] : [],
    testimonials: b.testimonials.length ? ["depoimentos reais"] : [],
    location:
      b.addressLines.length || b.hoursLines.length ? ["endereço e horários informados"] : [],
    pricing: b.serviceFacts.some((x) => x.price) ? ["preços informados"] : [],
    team: b.team.length ? ["equipe informada"] : [],
  };

  const microcopy: Record<string, string> = {
    ctaHint: b.contacts.whatsapp ? "Resposta pelo WhatsApp" : "Sem compromisso",
    formHint: "A equipe responde durante o horário de atendimento",
    galleryHint: "Registros do trabalho",
  };
  // FIDELIDADE LITERAL: frase entre aspas escrita pelo cliente na seção vira o título dela.
  for (const section of b.promptSections ?? []) {
    const key =
      ({ chef: "team", reservations: "contact", menu: "services" } as Record<string, string>)[
        section.key
      ] ?? section.key;
    if (!(key in sectionTitles)) continue;
    const quoted = section.lines
      .join(" ")
      .match(/["“']([^"”']{8,90})["”']/)?.[1]
      ?.trim();
    if (quoted && !/^(agendar|falar|ver|comprar|reservar|enviar)/i.test(quoted))
      sectionTitles[key] = quoted;
  }

  const sectionCopy = buildSectionCopy(b, s, sectionTitles);

  return auditCopyBrief({
    version: "NGE_COPY_V1",
    concept,
    headline,
    subheadline,
    hooks: uniqueHooks,
    benefits,
    arguments: [s.mainArgument, s.valueProposition, ...b.differentials].filter(Boolean),
    differentials: b.differentials,
    proof: s.proofsNeeded,
    objections,
    ctaPrimary: req.explicit.ctaPrimary ?? s.ctaPrimary,
    ctaSecondary: req.explicit.ctaSecondary ?? s.ctaSecondary,

    microcopy,
    sectionTitles,
    sectionCopy,
    contentNeeds,
  });
}

/** COPY QUALITY GATE — nada genérico, quebrado ou interno passa daqui. */
export function auditCopyBrief(c: CopyBrief): CopyBrief {
  return {
    ...c,
    hooks: c.hooks.filter((t) => isPublishable(t, { kind: "title" })),
    arguments: c.arguments.filter((t) => isPublishable(t, { kind: "body" })),
    benefits: c.benefits.filter((x) => isPublishable(x.p, { kind: "body" })),
    objections: c.objections.filter((x) => isPublishable(x.a, { kind: "body" })),
  };
}

export function copyBriefIssues(c: CopyBrief): string[] {
  const out: string[] = [];
  if (!c.headline || c.headline.length < 12) out.push("headline curta demais");
  if (c.headline === c.subheadline) out.push("headline e subheadline repetidas");
  if (c.hooks.length < 2) out.push("poucos ganchos");
  if (!isPublishable(c.headline, { kind: "headline" }))
    out.push("headline reprovada no gate de copy");
  if (!isPublishable(c.subheadline, { kind: "body" }))
    out.push("subtítulo reprovado no gate de copy");
  if (CLICHE_PATTERNS.some((rx) => rx.test(`${c.headline} ${c.subheadline} ${c.hooks.join(" ")}`)))
    out.push("copy genérica detectada");
  return out;
}
