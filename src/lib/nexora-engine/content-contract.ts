/**
 * WEBSITE CONTENT CONTRACT — a fonte oficial de conteúdo do site.
 *
 * A partir daqui, nenhuma etapa precisa reinterpretar o pedido bruto:
 * FATOS são imutáveis, COPY é criativa, e o que falta fica registrado como
 * ausência (nunca como texto no site).
 */
import type { ArchitecturePlan, AssetPlan, Briefing, CopyBrief, DesignSystem, Strategy, WebsiteContentContract } from "./types";
import { buildCtaPlan } from "./cta";
import { buildFaq } from "./faq";
import { sanitizeText } from "./sanitizer";

const QUESTION_BANK: Record<string, { question: string; options: string[] }> = {
  services: {
    question: "Quais serviços você oferece?",
    options: ["Listar meus serviços", "Ainda não defini", "Quero explicar"],
  },
  contact: {
    question: "Qual WhatsApp deve receber os contatos do site?",
    options: ["Informar número", "Prefiro usar e-mail", "Quero explicar"],
  },
  businessName: {
    question: "Qual é o nome do negócio, exatamente como deve aparecer no site?",
    options: ["Informar nome", "Ainda não tenho", "Quero explicar"],
  },
};

export function buildContentContract(args: {
  briefing: Briefing;
  strategy: Strategy;
  copy: CopyBrief;
  architecture: ArchitecturePlan;
  design: DesignSystem;
  assets: AssetPlan;
}): WebsiteContentContract {
  const { briefing: b, strategy: s, copy: c, design, assets } = args;
  const cta = buildCtaPlan(b, s);
  const explicitPrimary = b.explicitCtas?.find((item) => item.target === "whatsapp") ?? b.explicitCtas?.[0];
  if (explicitPrimary) {
    cta.primary.label = explicitPrimary.label;
    if (explicitPrimary.target === "whatsapp" && b.contacts.whatsapp) {
      const digits = b.contacts.whatsapp.replace(/\D/g, "");
      const number = digits.startsWith("55") ? digits : `55${digits}`;
      cta.primary.href = `https://wa.me/${number}${explicitPrimary.message ? `?text=${encodeURIComponent(explicitPrimary.message)}` : ""}`;
    }
  }

  const serviceDescriptions: Record<string, string> = {};
  b.serviceFacts.forEach((sv) => {
    const desc = sv.description ?? describeService(sv.name, b);
    const safe = sanitizeText(desc, { kind: "body" });
    if (safe) serviceDescriptions[sv.name] = safe;
  });

  const prohibited: string[] = [];
  if (!b.testimonials.length) prohibited.push("não citar depoimentos, avaliações ou notas de clientes");
  if (!b.team.length) prohibited.push("não citar profissionais, nomes de equipe ou quantidade de barbeiros/atendentes");
  if (!b.serviceFacts.some((x) => x.price)) prohibited.push("não citar preços, promoções ou descontos");
  if (!b.addressLines.length) prohibited.push("não citar endereço");
  if (!b.hoursLines.length) prohibited.push("não citar horários de funcionamento");
  prohibited.push("não citar prêmios, certificações, números de clientes ou anos de mercado não informados");
  b.constraints.forEach((x) => prohibited.push(x));

  const openQuestions = b.factsMissing
    .filter((k) => k in QUESTION_BANK)
    .filter((k) => k !== "contact" || !b.contacts.email)
    .map((field) => ({ field, ...QUESTION_BANK[field]! }));

  return {
    version: "NGE_CONTENT_CONTRACT_V1",
    businessFacts: {
      businessName: b.businessName,
      category: b.subniche ?? b.niche,
      audience: b.audience,
      services: b.serviceFacts.length ? b.serviceFacts : b.services.map((n) => ({ name: n, price: null, priceValue: null, description: null, raw: n })),
      prices: b.serviceFacts.filter((x) => x.price).map((x) => ({ service: x.name, price: x.price! })),
      address: b.addressLines,
      openingHours: b.hoursLines,
      whatsapp: b.contacts.whatsapp ?? null,
      phone: b.contacts.phone ?? null,
      email: b.contacts.email ?? null,
      instagram: b.contacts.instagram ?? null,
      differentiators: b.differentials,
      process: b.processSteps,
      team: b.team,
      testimonials: b.testimonials,
      location: b.location,
      otherVerifiedFacts: b.factsProvided,
      menuCategories: b.menuCategories,
      people: b.people,
      reservations: b.reservations,
      explicitCtas: b.explicitCtas,
      navigation: b.navigation,
      promptSections: b.promptSections,
      galleryRequests: b.galleryRequests,
      interactionRules: b.interactionRules,
    },
    strategicInsights: {
      positioning: b.positioning,
      primaryGoal: s.primaryGoal,
      customerPain: s.objections,
      desiredOutcome: s.secondaryGoal,
      valueProposition: s.valueProposition,
      conversionStrategy: `${b.desiredAction} via ${cta.channel}`,
    },
    copyContent: {
      hero: {
        headline: c.headline,
        subheadline: c.subheadline,
        eyebrow: b.location ? `${b.subniche ?? b.niche} · ${b.location}` : (b.subniche ?? b.niche),
      },
      sections: c.sectionTitles,
      sectionCopy: c.sectionCopy,
      serviceDescriptions,
      benefits: c.benefits,
      faq: buildFaq(b, s),
      ctas: { primary: cta.primary.label, secondary: cta.secondary.label },
      microcopy: c.microcopy,
    },
    contentRequirements: c.contentNeeds,
    missingInformation: b.factsMissing,
    prohibitedClaims: prohibited,
    sectionContent: {},
    ctaDestinations: {
      channel: cta.channel,
      base: cta.base,
      primary: cta.primary,
      secondary: cta.secondary,
      allowedSections: cta.allowedSections,
      displayContact: cta.displayContact,
    },
    assets: { bySection: assets.bySection, pool: assets.pool },
    designIntent: { mode: design.mode, hierarchy: design.hierarchy, density: design.density, fingerprint: design.fingerprint },
    openQuestions,
  };
}

/** Copy do serviço: criativa, mas presa ao nome real e ao posicionamento. */
export function describeService(name: string, b: Briefing): string {
  const n = name.toLowerCase();
  const tone =
    b.positioning === "luxury" || b.positioning === "premium"
      ? "com acabamento cuidadoso do início ao fim"
      : b.positioning === "economy"
        ? "com execução rápida e preço direto"
        : "com execução caprichada e tempo respeitado";
  return `${name}: atendimento ${tone}, do jeito que ficou combinado antes de começar${/combo|\+/.test(n) ? ", em um único horário" : ""}.`;
}
