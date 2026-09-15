/**
 * NEXORA — CATÁLOGO DE SEÇÕES (fonte única do que o motor sabe construir).
 *
 * Antes o schema aceitava `type: string` livre e a restrição real vivia no
 * `switch` do renderizador: o planejador podia produzir algo que o renderer
 * descartava em silêncio. Agora o catálogo é enumerado, cada tipo declara o
 * que precisa para existir, e todo tipo desconhecido é resolvido para o tipo
 * compatível mais próximo com registro estruturado — nunca degradado para um
 * título pelado.
 */
import { recordEngineError } from "./errors";

export const SECTION_TYPES = [
  // estrutura / narrativa
  "hero",
  "highlights",
  "services",
  "products",
  "menu",
  "benefits",
  "gallery",
  "about",
  "process",
  "testimonials",
  "team",
  "pricing",
  "faq",
  "stats",
  "location",
  // funcionalidades reais
  "contact",
  "contact_form",
  "booking",
  "cta",
  "footer",
] as const;

export type SectionType = (typeof SECTION_TYPES)[number];

const TYPE_SET = new Set<string>(SECTION_TYPES);

export function isSectionType(value: string): value is SectionType {
  return TYPE_SET.has(value);
}

export type SectionCapability = {
  /** Rótulo humano usado em relatórios. */
  label: string;
  /** A seção tem comportamento (não só aparência)? */
  functional: boolean;
  /** Dados reais sem os quais a seção não pode existir (antialucinação). */
  needs: string[];
  /** Para onde um pedido cai quando este tipo não tem dado. */
  fallback: SectionType | null;
};

export const SECTION_CAPABILITY: Record<SectionType, SectionCapability> = {
  hero: { label: "abertura", functional: false, needs: [], fallback: null },
  highlights: { label: "faixa de reforço", functional: false, needs: [], fallback: null },
  services: {
    label: "serviços",
    functional: false,
    needs: ["serviços ou produtos"],
    fallback: null,
  },
  products: { label: "produtos", functional: false, needs: ["produtos"], fallback: "services" },
  menu: {
    label: "cardápio",
    functional: false,
    needs: ["itens de cardápio"],
    fallback: "services",
  },
  benefits: { label: "diferenciais", functional: false, needs: [], fallback: null },
  gallery: { label: "galeria", functional: true, needs: ["imagens"], fallback: null },
  about: { label: "sobre", functional: false, needs: [], fallback: null },
  process: { label: "como funciona", functional: false, needs: [], fallback: null },
  testimonials: {
    label: "depoimentos",
    functional: false,
    needs: ["depoimentos reais"],
    fallback: null,
  },
  team: { label: "equipe", functional: false, needs: ["nomes da equipe"], fallback: null },
  pricing: {
    label: "preços",
    functional: false,
    needs: ["preços informados"],
    fallback: "services",
  },
  faq: { label: "dúvidas", functional: true, needs: ["perguntas e respostas"], fallback: null },
  stats: {
    label: "números",
    functional: false,
    needs: ["números informados pelo cliente"],
    fallback: "benefits",
  },
  location: {
    label: "localização e mapa",
    functional: true,
    needs: ["endereço ou horário"],
    fallback: null,
  },
  contact: {
    label: "canais de contato",
    functional: true,
    needs: ["um canal de contato"],
    fallback: null,
  },
  contact_form: {
    label: "formulário de contato",
    functional: true,
    needs: [],
    fallback: "contact",
  },
  booking: {
    label: "agendamento",
    functional: true,
    needs: ["canal de agendamento"],
    fallback: "contact",
  },
  cta: { label: "chamada final", functional: false, needs: [], fallback: null },
  footer: { label: "rodapé", functional: false, needs: [], fallback: null },
};

/** Apelidos que o cliente usa e que precisam cair no tipo certo do catálogo. */
const ALIASES: Array<[SectionType, RegExp]> = [
  [
    "contact_form",
    /^(contact_?form|form|formulario|formulário|lead|newsletter|inscricao|inscrição)$/i,
  ],
  [
    "booking",
    /^(booking|agendamento|agendar|reservas?|reservations|calendario|calendário|schedule)$/i,
  ],
  ["location", /^(map|mapa|maps|localizacao|localização|endereco|endereço|onde_estamos)$/i],
  ["menu", /^(menu|cardapio|cardápio)$/i],
  ["products", /^(products?|produtos?|catalogo|catálogo|loja|shop)$/i],
  ["gallery", /^(gallery|galeria|portfolio|portfólio|fotos|lightbox)$/i],
  ["testimonials", /^(testimonials?|depoimentos?|avaliacoes|avaliações|reviews?)$/i],
  ["stats", /^(stats|numeros|números|metricas|métricas|resultados)$/i],
  ["team", /^(team|equipe|chef|profissionais|barbeiros)$/i],
  [
    "services",
    /^(services?|servicos?|serviços?|tratamentos|procedimentos|features?|blog|articles|artigos|logos|clientes)$/i,
  ],
  ["contact", /^(contact|contato|whatsapp|fale_conosco)$/i],
  ["faq", /^(faq|duvidas|dúvidas|perguntas)$/i],
  ["about", /^(about|sobre|historia|história|quem_somos)$/i],
  ["process", /^(process|processo|etapas|passos|como_funciona|experiencia|experiência)$/i],
  ["benefits", /^(benefits?|beneficios|benefícios|diferenciais|vantagens)$/i],
  ["pricing", /^(pricing|precos|preços|valores|planos)$/i],
  ["highlights", /^(highlights?|destaques|strip)$/i],
  ["cta", /^(cta|chamada|call_to_action|conversao|conversão)$/i],
  ["footer", /^(footer|rodape|rodapé)$/i],
  ["hero", /^(hero|topo|banner|header|cabecalho|cabeçalho)$/i],
];

export type ResolvedSectionType = {
  type: SectionType;
  /** true quando o pedido chegou com um nome fora do catálogo. */
  substituted: boolean;
  from: string;
};

/**
 * Resolve qualquer nome de seção para o catálogo. Nunca retorna algo que o
 * renderizador não saiba desenhar; quando há substituição, registra o erro
 * estruturado com o requisito responsável.
 */
export function resolveSectionType(
  raw: string,
  opts?: { stage?: "PLANNING" | "COMPOSITION" | "RENDER"; requirement?: string },
): ResolvedSectionType {
  const key = String(raw ?? "").trim();
  const normalized = key
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]+/g, "_")
    .toLowerCase();
  if (isSectionType(normalized)) return { type: normalized, substituted: false, from: key };
  const alias = ALIASES.find(([, rx]) => rx.test(normalized));
  if (alias) {
    recordEngineError({
      code: "SECTION_TYPE_ALIASED",
      stage: opts?.stage ?? "PLANNING",
      cause: `tipo "${key}" não pertence ao catálogo`,
      severity: "info",
      recovery: `resolvido para "${alias[0]}"`,
      context: { requested: key, resolved: alias[0] },
      ...(opts?.requirement ? { requirement: opts.requirement } : {}),
    });
    return { type: alias[0], substituted: true, from: key };
  }
  recordEngineError({
    code: "UNSUPPORTED_COMPONENT",
    stage: opts?.stage ?? "PLANNING",
    cause: `tipo de seção "${key}" não existe no catálogo do motor`,
    severity: "critical",
    recovery: 'convertido em bloco de conteúdo real ("benefits") em vez de título vazio',
    context: { requested: key },
    ...(opts?.requirement ? { requirement: opts.requirement } : {}),
  });
  return { type: "benefits", substituted: true, from: key };
}
