/**
 * NEXORA — NARRATIVAS DE NEGÓCIO POR NICHO.
 *
 * Cada nicho tem uma narrativa naturalmente diferente. Estas listas são
 * POSSIBILIDADES ordenadas por lógica de negócio — não sequência obrigatória,
 * não template: o prompt do usuário sempre prevalece e o motor varia ordem,
 * layout, densidade e ritmo de forma determinística por seed.
 */

export type NicheNarrative = {
  niche: string;
  /** Arco narrativo (candidatos, em ordem de lógica comercial). */
  arc: string[];
  conversion: string;
  ctaLabel: string;
};

const N: NicheNarrative[] = [
  { niche: "restaurante", arc: ["hero", "experience", "catalog", "story", "differentiators", "gallery", "scheduling", "location"], conversion: "reservation", ctaLabel: "Reservar mesa" },
  { niche: "clinica", arc: ["hero", "offer", "people", "differentiators", "proof", "process", "scheduling", "location"], conversion: "booking", ctaLabel: "Agendar consulta" },
  { niche: "dentista", arc: ["hero", "offer", "people", "process", "proof", "gallery", "scheduling", "location"], conversion: "booking", ctaLabel: "Agendar avaliação" },
  { niche: "barbearia", arc: ["hero", "offer", "experience", "people", "gallery", "proof", "scheduling", "location"], conversion: "booking", ctaLabel: "Agendar horário" },
  { niche: "salao", arc: ["hero", "offer", "gallery", "people", "experience", "proof", "scheduling", "location"], conversion: "booking", ctaLabel: "Agendar horário" },
  { niche: "petshop", arc: ["hero", "offer", "process", "catalog", "people", "differentiators", "scheduling", "location"], conversion: "booking", ctaLabel: "Agendar atendimento" },
  { niche: "acaiteria", arc: ["hero", "catalog", "experience", "differentiators", "gallery", "proof", "contact", "location"], conversion: "purchase", ctaLabel: "Peça agora" },
  { niche: "mercadinho", arc: ["hero", "catalog", "differentiators", "offer", "process", "contact", "location"], conversion: "purchase", ctaLabel: "Ver produtos" },
  { niche: "academia", arc: ["hero", "offer", "experience", "people", "pricing", "proof", "scheduling", "location"], conversion: "signup", ctaLabel: "Começar treino" },
  { niche: "saas", arc: ["hero", "value", "offer", "differentiators", "process", "pricing", "faq", "conversion"], conversion: "signup", ctaLabel: "Começar agora" },
  { niche: "advocacia", arc: ["hero", "offer", "story", "people", "process", "proof", "contact", "location"], conversion: "contact", ctaLabel: "Falar com um advogado" },
  { niche: "imobiliaria", arc: ["hero", "catalog", "offer", "process", "people", "proof", "contact", "location"], conversion: "lead", ctaLabel: "Falar com um corretor" },
  { niche: "fotografo", arc: ["hero", "gallery", "story", "offer", "process", "pricing", "contact"], conversion: "contact", ctaLabel: "Solicitar orçamento" },
  { niche: "hotel", arc: ["hero", "experience", "catalog", "gallery", "differentiators", "proof", "scheduling", "location"], conversion: "reservation", ctaLabel: "Reservar estadia" },
  { niche: "oficina", arc: ["hero", "offer", "process", "differentiators", "proof", "people", "scheduling", "location"], conversion: "booking", ctaLabel: "Agendar serviço" },
  { niche: "ecommerce", arc: ["hero", "catalog", "differentiators", "proof", "faq", "conversion"], conversion: "purchase", ctaLabel: "Comprar agora" },
];

const ALIASES: Record<string, string> = {
  restaurante: "restaurante", restaurant: "restaurante", pizzaria: "restaurante", bistro: "restaurante", hamburgueria: "restaurante", cafeteria: "restaurante",
  clinica: "clinica", clínica: "clinica", clinic: "clinica", medico: "clinica", médico: "clinica", saude: "clinica", saúde: "clinica",
  dentista: "dentista", odontologia: "dentista", odontologica: "dentista",
  barbearia: "barbearia", barber: "barbearia", barbershop: "barbearia",
  salao: "salao", salão: "salao", "salao de beleza": "salao", estetica: "salao", estética: "salao", manicure: "salao",
  petshop: "petshop", "pet shop": "petshop", pet: "petshop", veterinaria: "petshop", veterinária: "petshop",
  acaiteria: "acaiteria", açaiteria: "acaiteria", acai: "acaiteria", açaí: "acaiteria", sorveteria: "acaiteria",
  mercadinho: "mercadinho", mercado: "mercadinho", minimercado: "mercadinho", hortifruti: "mercadinho",
  academia: "academia", gym: "academia", fitness: "academia", crossfit: "academia", pilates: "academia",
  saas: "saas", software: "saas", plataforma: "saas", startup: "saas", app: "saas",
  advocacia: "advocacia", advogado: "advocacia", juridico: "advocacia", jurídico: "advocacia", law: "advocacia",
  imobiliaria: "imobiliaria", imobiliária: "imobiliaria", corretor: "imobiliaria", imoveis: "imobiliaria", imóveis: "imobiliaria",
  fotografo: "fotografo", fotógrafo: "fotografo", fotografia: "fotografo", photography: "fotografo", studio: "fotografo",
  hotel: "hotel", pousada: "hotel", hostel: "hotel", resort: "hotel",
  oficina: "oficina", mecanica: "oficina", mecânica: "oficina", automotiva: "oficina", "auto center": "oficina",
  ecommerce: "ecommerce", loja: "ecommerce", "e-commerce": "ecommerce", store: "ecommerce", shop: "ecommerce",
};

const DEFAULT_NARRATIVE: NicheNarrative = {
  niche: "generico",
  arc: ["hero", "value", "offer", "differentiators", "story", "proof", "contact"],
  conversion: "contact",
  ctaLabel: "Falar com a equipe",
};

/** Resolve o nicho a partir de texto livre (nicho + negócio + prompt). */
export function resolveNarrative(...sources: Array<string | undefined>): NicheNarrative {
  const text = sources.filter(Boolean).join(" ").toLowerCase();
  let best: { key: string; at: number } | null = null;
  for (const [alias, key] of Object.entries(ALIASES)) {
    const at = text.indexOf(alias);
    if (at < 0) continue;
    if (!best || at < best.at || (at === best.at && alias.length > key.length)) best = { key, at };
  }
  if (!best) return DEFAULT_NARRATIVE;
  return N.find((n) => n.niche === best!.key) ?? DEFAULT_NARRATIVE;
}

export const NARRATIVES = N;
export { DEFAULT_NARRATIVE };

/** CTA por estratégia de conversão — o nicho refina o rótulo. */
export const CTA_BY_STRATEGY: Record<string, string> = {
  booking: "Agendar horário",
  reservation: "Reservar",
  purchase: "Comprar agora",
  lead: "Solicitar contato",
  contact: "Falar com a equipe",
  signup: "Começar agora",
  discovery: "Conhecer",
};
