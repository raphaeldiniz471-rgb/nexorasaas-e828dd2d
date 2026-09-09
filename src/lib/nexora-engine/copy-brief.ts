/**
 * ETAPA 3 — COPY STRATEGIST.
 * A copy é criativa; os FATOS são intocáveis. Quando o dado não existe no
 * briefing, a frase não é escrita — nunca vira "não informado".
 */
import type { Briefing, CopyBrief, Strategy } from "./types";
import { pickBySeed } from "./seed";
import { CLICHE_PATTERNS, isPublishable, sanitizeText } from "./sanitizer";
import { extractRequirements } from "./requirements";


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

export function buildCopyBrief(b: Briefing, s: Strategy, seed: string): CopyBrief {
  const brand = b.businessName?.trim() || "";
  const req = extractRequirements(b.rawPrompt);
  const concept = pickBySeed(CONCEPTS, `${seed}|concept|${b.niche}|${s.primaryGoal}`);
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

  const namedServices = b.serviceFacts.slice(0, 3).map((x) => x.name.toLowerCase());
  const subLead = titleize(b.differentials[0] ?? s.valueProposition);
  const serviceList = namedServices.length > 1 ? `${namedServices.slice(0, -1).join(", ")} e ${namedServices.at(-1)}` : namedServices[0] ?? "";
  const subServices = serviceList ? `${b.niche === "restaurante" ? "No cardápio" : "Entre os serviços"}: ${serviceList}` : "";

  const subClose = b.contacts.whatsapp ? "Agendamento direto pelo WhatsApp." : "";
  const subheadline =
    req.explicit.heroSubtitle ??
    (sanitizeText([`${subLead}.`, subServices ? `${titleize(subServices)}.` : "", subClose].filter(Boolean).join(" "), { kind: "body" }) ||
      s.whyTheyAct);



  const priced = b.serviceFacts.filter((x) => x.price);
  const hooks = [
    s.mainArgument,
    namedServices.length ? `${titleize(namedServices[0]!)}${namedServices[1] ? ` e ${namedServices[1]}` : ""} com hora marcada` : "",
    priced.length ? `Valores a partir de ${priced.reduce((a, x) => (x.priceValue! < a.priceValue! ? x : a)).price}` : "",
    b.hoursLines.length ? `Atendimento ${b.hoursLines[0]!.toLowerCase()}` : "",
    b.differentials[0] ?? "",
  ]
    .map((h) => sanitizeText(h, { kind: "title" }))
    .filter(Boolean);
  const uniqueHooks = Array.from(new Set(hooks.map((h) => h.trim()))).slice(0, 4);


  // Benefício = fato + consequência concreta para o cliente. Sem molde fixo.
  const benefitDetail = (h: string, i: number): string => {
    const fact = b.serviceFacts[i] ?? b.serviceFacts[0];
    if (b.differentials[i] && b.differentials[i] !== h) return `${titleize(b.differentials[i]!)}.`;
    if (fact?.description) return `${titleize(fact.description)}.`;
    if (fact?.price) return `${titleize(fact.name)}: ${fact.price}, valor combinado antes de começar.`;
    if (b.hoursLines.length) return `${titleize(h)} — atendimento ${b.hoursLines[0]!.toLowerCase()}.`;
    if (b.location) return `${titleize(h)} — atendimento ${b.location ? `em ${b.location}` : "com hora marcada"}.`;
    return `${titleize(h)}.`;
  };
  const benefits = s.benefits
    .map((h, i) => ({
      h: h.length > 60 ? h.slice(0, 60) : h,
      p: benefitDetail(h, i),
    }))
    .filter((x) => isPublishable(x.h, { kind: "title" }) && isPublishable(x.p, { kind: "body" }));


  const objections = s.objections.map((q) => ({
    q,
    a: b.hoursLines.length && /hor[áa]rio|chego|onde/i.test(q)
      ? `Atendemos ${b.hoursLines.join(" · ")}.`
      : "Combinamos tudo antes de começar: o que será feito, quanto tempo leva e quanto custa.",
  }));

  const sectionTitles: Record<string, string> = {
    hero: headline,
    services: b.niche === "restaurante" ? "Cardápio" : b.products.length && !b.services.length ? "Produtos" : "Serviços e valores",
    benefits: "Por que a diferença aparece",
    gallery: "Trabalhos e ambiente",
    about: brand ? `Sobre a ${brand}` : "Sobre o trabalho",
    process: "Como funciona",
    testimonials: "O que dizem os clientes",
    team: "Quem atende você",
    faq: "Dúvidas frequentes",
    location: "Onde estamos e horários",
    contact: "Fale com a gente",
    cta: `Pronto para ${s.ctaPrimary.toLowerCase()}?`,
    pricing: "Valores",
    highlights: "Em resumo",
  };

  const contentNeeds: Record<string, string[]> = {
    services: b.serviceFacts.length ? ["serviços informados pelo usuário"] : [],
    testimonials: b.testimonials.length ? ["depoimentos reais"] : [],
    location: b.addressLines.length || b.hoursLines.length ? ["endereço e horários informados"] : [],
    pricing: b.serviceFacts.some((x) => x.price) ? ["preços informados"] : [],
    team: b.team.length ? ["equipe informada"] : [],
  };

  const microcopy: Record<string, string> = {
    ctaHint: b.contacts.whatsapp ? "Resposta pelo WhatsApp" : "Sem compromisso",
    formHint: "A equipe responde durante o horário de atendimento",
    galleryHint: "Registros do trabalho",
  };

  return auditCopyBrief({
    version: "NGE_COPY_V1",
    concept,
    headline,
    subheadline,
    hooks: uniqueHooks,
    benefits,
    arguments: [s.mainArgument, s.valueProposition, ...b.differentials].filter(Boolean).slice(0, 6),
    differentials: b.differentials,
    proof: s.proofsNeeded,
    objections,
    ctaPrimary: req.explicit.ctaPrimary ?? s.ctaPrimary,
    ctaSecondary: req.explicit.ctaSecondary ?? s.ctaSecondary,

    microcopy,
    sectionTitles,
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
  if (!isPublishable(c.headline, { kind: "headline" })) out.push("headline reprovada no gate de copy");
  if (!isPublishable(c.subheadline, { kind: "body" })) out.push("subtítulo reprovado no gate de copy");
  if (CLICHE_PATTERNS.some((rx) => rx.test(`${c.headline} ${c.subheadline} ${c.hooks.join(" ")}`))) out.push("copy genérica detectada");
  return out;
}
