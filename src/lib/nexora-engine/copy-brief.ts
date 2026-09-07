/**
 * ETAPA 3 — COPY STRATEGIST.
 * A copy é planejada ANTES da arquitetura final. Nada é inventado: quando o
 * dado não existe no briefing, a estrutura fica neutra ou a informação é omitida.
 */
import type { Briefing, CopyBrief, Strategy } from "./types";
import { pickBySeed } from "./seed";

const GENERIC = [
  /qualidade que voc[êe] merece/i,
  /clique aqui/i,
  /os melhores da cidade/i,
  /solu[çc][õo]es? completas? para voc[êe]/i,
  /bem-?vindo ao nosso site/i,
];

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
  const brand = b.businessName ?? `[Nome do negócio]`;
  const concept = pickBySeed(CONCEPTS, `${seed}|concept|${b.niche}|${s.primaryGoal}`);

  const offer = b.offer ?? b.services[0] ?? null;
  const place = b.location ? ` em ${b.location}` : "";

  const headline = offer
    ? `${titleize(offer)}${place} com o padrão da ${brand}`
    : b.differentials[0]
      ? `${titleize(b.differentials[0])}`
      : `${brand}${place}: ${s.valueProposition}`;

  const subheadline = s.whyTheyAct;

  const hooks = [
    s.mainArgument,
    b.services.length ? `${b.services.length} ${b.services.length === 1 ? "serviço" : "serviços"} descritos com clareza` : "O que está incluído, sem letras miúdas",
    b.factsMissing.includes("prices") ? "Você entende o processo antes de decidir" : "Valores apresentados de forma direta",
    `${titleize(s.ctaPrimary.toLowerCase())} sem burocracia`,
  ].filter(Boolean);

  const benefits = s.benefits.map((h) => ({
    h: h.length > 60 ? h.slice(0, 60) : h,
    p: `${titleize(h)} — aplicado em cada atendimento da ${brand}.`,
  }));

  const objections = s.objections.map((q) => ({
    q,
    a: b.factsMissing.includes("hours") && /hor[áa]rio|chego|onde/i.test(q)
      ? "Fale com a equipe para confirmar disponibilidade e endereço atualizados."
      : `Explicamos exatamente como funciona antes de qualquer compromisso.`,
  }));

  const sectionTitles: Record<string, string> = {
    hero: headline,
    services: b.niche === "restaurante" ? "Cardápio" : b.products.length && !b.services.length ? "Produtos" : "Serviços",
    benefits: "Por que a diferença aparece",
    gallery: "Trabalhos e ambiente",
    about: `Sobre a ${brand}`,
    process: "Como funciona",
    testimonials: "O que dizem os clientes",
    team: "Quem atende você",
    faq: "Dúvidas frequentes",
    location: "Onde estamos",
    contact: "Fale com a gente",
    cta: `Pronto para ${s.ctaPrimary.toLowerCase()}?`,
    pricing: "Planos e valores",
  };

  const contentNeeds: Record<string, string[]> = {
    services: b.services.length ? ["serviços informados pelo usuário"] : ["descrição neutra da oferta"],
    testimonials: b.factsMissing.includes("testimonials") ? ["marcar depoimentos como demonstrativos ou omitir"] : ["depoimentos reais"],
    location: b.address ? ["endereço informado"] : ["omitir endereço: não informado"],
    pricing: b.factsMissing.includes("prices") ? ["omitir preços: não informados"] : ["preços informados"],
    team: b.factsMissing.includes("team") ? ["omitir equipe: não informada"] : ["equipe informada"],
  };

  const microcopy: Record<string, string> = {
    ctaHint: b.contacts.whatsapp ? "Resposta pelo WhatsApp" : "Sem compromisso",
    formHint: "Retornamos no mesmo horário comercial",
    galleryHint: "Registros reais do trabalho",
  };

  const brief: CopyBrief = {
    version: "NGE_COPY_V1",
    concept,
    headline,
    subheadline,
    hooks,
    benefits,
    arguments: [s.mainArgument, s.valueProposition, ...b.differentials].filter(Boolean).slice(0, 6),
    differentials: b.differentials,
    proof: s.proofsNeeded,
    objections,
    ctaPrimary: s.ctaPrimary,
    ctaSecondary: s.ctaSecondary,
    microcopy,
    sectionTitles,
    contentNeeds,
  };

  return auditCopyBrief(brief);
}

/** Remove frases genéricas antes de qualquer uso downstream. */
export function auditCopyBrief(c: CopyBrief): CopyBrief {
  const scrub = (t: string) => (GENERIC.some((rx) => rx.test(t)) ? "" : t);
  return {
    ...c,
    headline: scrub(c.headline) || c.headline.replace(/qualidade que voc[êe] merece/gi, "padrão consistente"),
    hooks: c.hooks.map(scrub).filter(Boolean),
    arguments: c.arguments.map(scrub).filter(Boolean),
  };
}

export function copyBriefIssues(c: CopyBrief): string[] {
  const out: string[] = [];
  if (!c.headline || c.headline.length < 12) out.push("headline curta demais");
  if (c.headline === c.subheadline) out.push("headline e subheadline repetidas");
  if (c.hooks.length < 2) out.push("poucos ganchos");
  if (GENERIC.some((rx) => rx.test(`${c.headline} ${c.subheadline} ${c.hooks.join(" ")}`))) out.push("copy genérica detectada");
  return out;
}
