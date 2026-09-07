/**
 * NEXORA — SITE JOURNEY ENGINE (V45)
 *
 * Corrige sites curtos e com áreas essenciais escondidas no menu.
 * Define a JORNADA da página (ATENÇÃO → INTERESSE → VALOR → CONFIANÇA →
 * PROVA → OBJEÇÕES → AÇÃO) a partir da intenção declarada no prompt, do nicho
 * e das informações realmente fornecidas pelo cliente.
 *
 * REGRAS:
 *  - nenhuma seção existe "para preencher": cada papel tem função declarada;
 *  - nenhum dado é inventado (endereço, horário, preço, depoimento, equipe);
 *  - Serviços, Contato, Sobre e Agendamento nunca são áreas escondidas.
 */

import type { CopyStrategyKind } from "./copy-intelligence.server";

export type JourneyRole =
  | "hero"
  | "benefits"
  | "services"
  | "gallery"
  | "experience"
  | "about"
  | "testimonials"
  | "team"
  | "process"
  | "faq"
  | "location"
  | "contact"
  | "cta";

export type ContactFacts = {
  whatsapp?: string;
  phone?: string;
  email?: string;
  instagram?: string;
  address?: string;
  hours?: string;
  hasAny: boolean;
};

export type SiteJourneyPlan = {
  strategy: CopyStrategyKind;
  roles: JourneyRole[];
  /** Papel → função declarada (usada na diretiva e na auditoria). */
  purpose: Record<string, string>;
  contacts: ContactFacts;
  navItems: Array<{ label: string; href: string }>;
  visualNiche: boolean;
  localBusiness: boolean;
};

/** Ordem-base da jornada por intenção comercial declarada. */
const BY_STRATEGY: Record<string, JourneyRole[]> = {
  sell: ["hero", "benefits", "services", "gallery", "experience", "testimonials", "faq", "about", "contact", "cta"],
  booking: ["hero", "services", "benefits", "process", "gallery", "team", "testimonials", "faq", "location", "contact", "cta"],
  attention: ["hero", "gallery", "benefits", "services", "experience", "testimonials", "about", "faq", "contact", "cta"],
  trust: ["hero", "benefits", "team", "services", "process", "testimonials", "about", "faq", "location", "contact", "cta"],
  brand: ["hero", "about", "experience", "gallery", "services", "benefits", "testimonials", "contact", "cta"],
  exclusivity: ["hero", "experience", "services", "gallery", "benefits", "about", "testimonials", "faq", "location", "contact", "cta"],
  differentiation: ["hero", "benefits", "services", "gallery", "process", "testimonials", "faq", "about", "contact", "cta"],
  quote: ["hero", "services", "benefits", "process", "gallery", "testimonials", "faq", "contact", "cta"],
  contact: ["hero", "services", "benefits", "process", "testimonials", "faq", "location", "contact", "cta"],
};

const PURPOSE: Record<JourneyRole, string> = {
  hero: "prender a atenção e deixar imediatamente claro o que é o negócio e qual ação tomar",
  benefits: "mostrar objetivamente por que escolher este negócio (diferenciais reais)",
  services: "apresentar serviços/produtos principais com nome, descrição, benefício e CTA",
  gallery: "prova visual: trabalhos, produtos, ambiente ou resultados",
  experience: "o que o cliente pode esperar ao escolher o negócio",
  about: "identidade, posicionamento e personalidade da marca (sem inventar história)",
  testimonials: "prova social real (nunca avaliações fabricadas)",
  team: "profissionais/especialistas do negócio (nunca pessoas fictícias)",
  process: "explicar de forma simples como funciona contratar/agendar/comprar",
  faq: "reduzir as objeções reais do nicho",
  location: "endereço, horários e rota quando informados",
  contact: "canais diretos de contato, visíveis fora do menu",
  cta: "fechar a jornada na ação principal declarada pelo cliente",
};

const VISUAL_NICHES =
  /barbear|salã|salao|cabelo|est[eé]tic|tatu|tattoo|fotograf|arquitet|design|decora|moda|restaurante|pizzar|hamburg|caf[eé]|confeit|padari|buffet|pet|jardin|paisag|reforma|marcenar|academia|studio|est[uú]dio|nail|unhas|sobrancelh|maquia/i;

const LOCAL_NICHES =
  /barbear|salã|salao|cl[ií]nic|consult[oó]rio|restaurante|pizzar|hamburg|caf[eé]|padari|pet|academia|studio|est[uú]dio|loja|oficina|autoc|lava|escola|creche|advocac|imobili|mercado|farm[aá]c|dentist|fisioter|nutri|barbe/i;

const TEAM_NICHES =
  /barbear|salã|salao|cl[ií]nic|consult[oó]rio|advocac|contabil|dentist|fisioter|nutri|escola|ag[eê]ncia|est[uú]dio|academia|arquitet|imobili/i;

export function extractContactFacts(prompt: string): ContactFacts {
  const raw = String(prompt ?? "");
  const PHONE = /((?:\+?55\s*)?(?:\(\d{2}\)|\d{2})\s*\d{4,5}[-\s.]?\d{4})/;
  const whatsapp = raw.match(new RegExp(`whats?app[^\\d+(]{0,12}${PHONE.source}`, "i"))?.[1];
  const phone = raw.match(new RegExp(`(?:tel(?:efone)?|fone|contato)[^\\d+(]{0,12}${PHONE.source}`, "i"))?.[1];
  const email = raw.match(/[\w.+-]+@[\w-]+\.[\w.]{2,}/)?.[0];
  const instagram = raw.match(/(?:instagram[^\w@]{0,10})?(@[a-z0-9._]{2,30})/i)?.[1];
  const address = raw.match(
    /(?:endere[çc]o\s*[:\-]?\s*|fica(?:mos)?\s+(?:na|no|em)\s+|localizad[oa]\s+(?:na|no|em)\s+)?((?:rua|avenida|av\.|alameda|travessa|rodovia|praça|praca)\s+[^\n;.]{4,110})/i,
  )?.[1];

  const hours = raw.match(
    /(?:hor[áa]rio[s]?(?:\s+de\s+funcionamento)?|atendemos|abrimos|funciona(?:mos)?)\s*[:\-]?\s*([^\n;.]{4,90})/i,
  )?.[1];
  const facts: ContactFacts = {
    whatsapp: whatsapp?.trim(),
    phone: phone?.trim(),
    email: email?.trim(),
    instagram: instagram?.trim(),
    address: address?.trim(),
    hours: hours?.trim(),
    hasAny: false,
  };
  facts.hasAny = Boolean(facts.whatsapp || facts.phone || facts.email || facts.instagram || facts.address || facts.hours);
  return facts;
}

const NAV_LABEL: Partial<Record<JourneyRole, { label: string; href: string }>> = {
  services: { label: "Serviços", href: "#servicos" },
  gallery: { label: "Galeria", href: "#galeria" },
  about: { label: "Sobre", href: "#sobre" },
  team: { label: "Equipe", href: "#equipe" },
  testimonials: { label: "Depoimentos", href: "#depoimentos" },
  faq: { label: "Dúvidas", href: "#faq" },
  location: { label: "Localização", href: "#localizacao" },
  contact: { label: "Contato", href: "#contato" },
};

const NICHE_SERVICE_LABEL: Array<[RegExp, string]> = [
  [/restaurante|pizzar|hamburg|caf[eé]|confeit|padari|buffet|comida|lanchonete/i, "Cardápio"],
  [/loja|ecommerce|e-commerce|produtos|cat[aá]logo|moda|boutique/i, "Produtos"],
  [/im[oó]vel|imobili/i, "Imóveis"],
  [/curso|escola|treinamento|mentoria/i, "Cursos"],
];

export function serviceLabelFor(niche: string, prompt: string): string {
  const hay = `${niche} ${prompt}`;
  for (const [rx, label] of NICHE_SERVICE_LABEL) if (rx.test(hay)) return label;
  return "Serviços";
}

export function planSiteJourney(input: {
  prompt: string;
  niche?: string;
  strategy?: CopyStrategyKind;
  plannedSections?: string[];
  hasUserTestimonials?: boolean;
  imageCount?: number;
}): SiteJourneyPlan {
  const prompt = String(input.prompt ?? "");
  const niche = String(input.niche ?? "");
  const hay = `${niche} ${prompt}`;
  const strategy = (input.strategy ?? "booking") as CopyStrategyKind;
  const contacts = extractContactFacts(prompt);
  const visualNiche = VISUAL_NICHES.test(hay) || (input.imageCount ?? 0) >= 3;
  const localBusiness = LOCAL_NICHES.test(hay) || Boolean(contacts.address);

  const base = BY_STRATEGY[strategy] ?? BY_STRATEGY.booking;
  const requested = new Set((input.plannedSections ?? []).map((s) => String(s).toLowerCase()));

  const roles = base.filter((role) => {
    if (role === "gallery") return visualNiche || requested.has("gallery");
    if (role === "location") return localBusiness || Boolean(contacts.address || contacts.hours);
    if (role === "team") return TEAM_NICHES.test(hay) || requested.has("team") || requested.has("people");
    if (role === "process") return !/minimal|simples e curto/i.test(prompt);
    return true;
  });

  // Papéis pedidos explicitamente pela arquitetura visual entram mesmo fora da base.
  for (const extra of ["gallery", "team", "faq", "pricing"] as const) {
    if (requested.has(extra) && !roles.includes(extra as JourneyRole) && extra !== "pricing") {
      roles.splice(Math.max(1, roles.length - 3), 0, extra as JourneyRole);
    }
  }

  const navItems = roles
    .map((role) => NAV_LABEL[role])
    .filter(Boolean)
    .map((item) => item as { label: string; href: string });

  return {
    strategy,
    roles,
    purpose: Object.fromEntries(roles.map((r) => [r, PURPOSE[r]])),
    contacts,
    navItems,
    visualNiche,
    localBusiness,
  };
}

/** Diretiva estrutural injetada no prompt de geração. */
export function journeyDirective(plan: SiteJourneyPlan, serviceLabel = "Serviços"): string {
  const c = plan.contacts;
  const provided = [
    c.whatsapp && `WhatsApp ${c.whatsapp}`,
    c.phone && `Telefone ${c.phone}`,
    c.email && `E-mail ${c.email}`,
    c.instagram && `Instagram ${c.instagram}`,
    c.address && `Endereço ${c.address}`,
    c.hours && `Horários ${c.hours}`,
  ].filter(Boolean) as string[];

  return `

ESTRUTURA OBRIGATÓRIA DO SITE (JORNADA COMPLETA — NÃO ENTREGUE LANDING CURTA):
A página deve percorrer ATENÇÃO → INTERESSE → VALOR → CONFIANÇA → PROVA → REDUÇÃO DE OBJEÇÕES → AÇÃO.
Ordem das seções decidida pela intenção "${plan.strategy}" (respeite esta ordem):
${plan.roles.map((r, i) => `${i + 1}. ${r} — ${plan.purpose[r]}`).join("\n")}

REGRAS DE SEÇÃO:
- Cada seção tem copy própria e função clara. Proibido repetir a mesma ideia em seções diferentes ou alongar com texto genérico.
- "${serviceLabel}" é ÁREA PRINCIPAL e fica visível na página (id="servicos"), com nome, descrição, benefício quando relevante, preço SOMENTE se o cliente informou, e CTA em cada item.
- Depoimentos: use apenas avaliações fornecidas pelo cliente. Sem avaliações, entregue a estrutura elegante da seção preparada para receber avaliações reais, sem inventar nomes ou frases.
- Equipe: nunca crie pessoas fictícias apresentadas como reais; use estrutura preparada quando não houver dados.
- Sobre: apresente posicionamento e personalidade sem inventar história, datas ou números.
- Localização/horários/contato: exiba apenas dados informados${provided.length ? ` — DADOS REAIS FORNECIDOS: ${provided.join(" | ")}` : " — nenhum dado foi fornecido, então use campos preparados, sem inventar endereço, telefone ou horário"}.
- Contato precisa de área própria na página (id="contato"), nunca apenas dentro de menu.
- CTA final direcionado à ação principal do cliente.
- Footer com informações essenciais, links, redes sociais quando fornecidas, contato e direitos autorais.

REGRA DE NAVEGAÇÃO:
- Desktop: navegação horizontal visível com ${plan.navItems.map((n) => n.label).join(", ")} + botão de ação principal.
- Mobile: menu hambúrguer, mas o botão de ação principal continua visível no topo.
- É PROIBIDO esconder Serviços, Produtos, Cardápio, Contato, Agendamento ou Sobre atrás de um menu de três pontos.`;
}

/** Verificação automática antes de finalizar o site. */
export function auditJourney(html: string, plan: SiteJourneyPlan): { ok: boolean; missing: JourneyRole[] } {
  const h = String(html ?? "");
  const has = (role: JourneyRole): boolean => {
    if (role === "hero") return /<h1\b/i.test(h);
    if (role === "cta") return /data-section=["']cta["']|id=["']cta["']/i.test(h) || /<a[^>]+class=["'][^"']*nx-btn/i.test(h);
    const id = ({
      services: "servicos",
      gallery: "galeria",
      about: "sobre",
      team: "equipe",
      testimonials: "depoimentos",
      faq: "faq",
      location: "localizacao",
      contact: "contato",
      benefits: "diferenciais",
      experience: "experiencia",
      process: "processo",
    } as Record<string, string>)[role];
    return (
      new RegExp(`data-section=["']${role}["']`, "i").test(h) ||
      (Boolean(id) && new RegExp(`id=["']${id}["']`, "i").test(h))
    );
  };
  const missing = plan.roles.filter((r) => !has(r));
  return { ok: missing.length === 0, missing };
}
