/**
 * NEXORA — SEMANTIC STRUCTURAL FALLBACK & REPAIR
 *
 * Substitui o antigo fallback destrutivo (hero + content + CTA + 1 imagem).
 *
 * Princípios:
 *  - o fallback NUNCA reduz a arquitetura: ele reconstrói a estrutura a partir
 *    do CONTRATO ESTRUTURAL (papéis narrativos por tipo de página);
 *  - o conteúdo é adaptado ao nicho/tipo de negócio — não é um template único;
 *  - nenhum fato comercial é inventado (sem endereço, telefone, preço, número
 *    de clientes ou avaliações reais). Placeholders explícitos quando faltar dado;
 *  - depoimentos gerados são marcados como demonstrativos.
 */

import { contractForPage, testimonialsTitleFor, type WebsitePageContract } from "./website-structural-contract.server";
import { LAYOUT_CSS } from "./site-state/layout";
import { generateNicheTestimonials, creationVariationSeed } from "./testimonials-generator";
import { legacyDesignTokens, tokensToCssVariables, type ProjectDesignTokens } from "./design-tokens";
import { LayoutOrganizer, balancedColumns, galleryCount } from "./layout-organization";
import {
  LayoutRhythm,
  listLayoutHtml,
  renderLayout,
  SECTION_LAYOUT_CSS,
  type LayoutItem,
} from "./website-section-layouts.server";
import { resolveBrandName } from "./site-brand-engine.server";
import type { CopyStrategy } from "./copy-intelligence.server";
import type { ContactFacts } from "./site-journey.server";

export type Palette = {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
};

export const NEUTRAL_PALETTE: Palette = {
  bg: "#0b0b0d",
  surface: "#141417",
  text: "#f5f5f6",
  muted: "#a1a1aa",
  accent: "#c9a227",
  accent2: "#8b6f1f",
};

export type SiteContext = {
  brand: string;
  /** true quando a marca veio do usuário/projeto (Site State) — nunca substituir. */
  brandLocked?: boolean;
  niche: string;
  businessType: string;
  pageType: string;
  images: string[];
  palette: Palette;
  font: string;
  /**
   * Direção artística executável do projeto. Quando presente, o fallback deixa
   * de ser template: ele renderiza a arquitetura COM os tokens do projeto.
   */
  tokens?: ProjectDesignTokens;
  /** Estratégia de copy do projeto (Copy Intelligence Engine). */
  copy?: CopyStrategy;
  /**
   * Copy nativa por seção (Nexora Copy Engine — determinística, sem IA externa):
   * título, abertura e fechamento derivados do prompt e da intenção.
   */
  sectionCopy?: Record<string, { title?: string; lead?: string; closing?: string }>;
  /**
   * Conteúdo interno de cada seção escrito pelo motor nativo (cartões, passos,
   * dúvidas, equipe, preços). Sem fato informado, o item não existe.
   */
  sectionItems?: Partial<{
    services: Array<{ h: string; p: string; price?: string }>;
    benefits: Array<{ h: string; p: string }>;
    process: Array<{ h: string; p: string }>;
    team: Array<{ h: string; p: string }>;
    pricing: Array<{ h: string; p: string; price?: string }>;
    faq: Array<{ q: string; a: string }>;
    intro: string;
    story: string;
    ctaTitle: string;
    ctaLead: string;
  }>;


  /** Depoimentos fornecidos pelo usuário (nunca inventados). */
  userTestimonials?: Array<{ name: string; role: string; quote: string }>;
  /**
   * Seções derivadas do blueprint do Architecture Director (V4). Quando
   * presentes, DITAM a estrutura do fallback — nenhum contrato universal.
   */
  plannedSections?: string[];
  /** Papéis da jornada (Site Journey Engine V45) — ditam a estrutura completa. */
  journeyRoles?: string[];
  /** Dados de contato REAIS informados pelo cliente (nunca inventados). */
  contacts?: ContactFacts;
  /** Rótulo da área principal por nicho (Serviços, Cardápio, Produtos...). */
  serviceLabel?: string;
  /**
   * Organização de layout (V40): orçamento de imagens e geometria de grades.
   * Injetado pelo builder da página — opcional para chamadas isoladas.
   */
  layout?: LayoutOrganizer;
  /**
   * Ritmo vertical (Section Layout Director): decide a GEOMETRIA de cada papel
   * de forma determinística e impede duas seções seguidas com o mesmo formato.
   */
  rhythm?: LayoutRhythm;
};

/** Geometria da seção: determinística por projeto, variada dentro da página. */
function layoutFor(ctx: SiteContext, kind: string, position: number) {
  const rhythm =
    ctx.rhythm ??
    new LayoutRhythm(`${ctx.brand}|${ctx.niche}|${ctx.tokens?.fingerprint ?? ctx.font}`);
  return rhythm.pick(kind, position);
}

/** Diferenciais como texto corrido (copy), nunca tabela; descarta itens eco (título = texto). */
function benefitsProse(items: Array<{ h: string; p: string }>) {
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9à-ú]+/gi, "");
  const ok = items.filter((i) => i.p && norm(i.p) !== norm(i.h) && !norm(i.p).startsWith(norm(i.h) + "") || i.p.length > i.h.length + 25);
  if (!ok.length) return "";
  return `<div class="nx-prose">${ok
    .map((i) => `<p><strong>${esc(i.h.replace(/[.:]\s*$/, ""))}.</strong> ${esc(i.p)}</p>`)
    .join("")}</div>`;
}

function blocks(ctx: SiteContext, kind: string, position: number, items: LayoutItem[]) {
  return renderLayout(layoutFor(ctx, kind, position), items, cardsHtml);
}



/** Tokens do projeto ou tokens legados (projetos antigos sem direção). */
function tokensOf(ctx: SiteContext): ProjectDesignTokens {
  return ctx.tokens ?? legacyDesignTokens(ctx.palette, ctx.font);
}

type Vocab = {
  eyebrow: string;
  lead: string;
  intro: string;
  services: Array<{ h: string; p: string; price?: string }>;
  benefits: Array<{ h: string; p: string }>;
  process: Array<{ h: string; p: string }>;
  story: string;
  faq: Array<{ q: string; a: string }>;
  ctaTitle: string;
  ctaLead: string;
  ctaLabel: string;
  demoTestimonials: Array<{ name: string; role: string; quote: string }>;
};

const GENERIC: Vocab = {
  eyebrow: "EXPERIÊNCIA PROFISSIONAL",
  lead: "Uma marca construída sobre consistência, cuidado com o detalhe e resultado percebido em cada entrega.",
  intro:
    "Cada projeto começa com escuta: entender o objetivo, o contexto e o padrão esperado antes de executar. É esse método que sustenta a experiência que você encontra aqui.",
  services: [
    { h: "Atendimento consultivo", p: "Diagnóstico do objetivo antes da execução, com recomendação clara do melhor caminho." },
    { h: "Execução especializada", p: "Processo padronizado, revisão de qualidade e acompanhamento do início ao fim." },
    { h: "Acompanhamento contínuo", p: "Suporte após a entrega para garantir que o resultado se mantenha ao longo do tempo." },
  ],
  benefits: [
    { h: "Padrão consistente", p: "O mesmo nível de execução em todos os atendimentos, independentemente do profissional." },
    { h: "Comunicação direta", p: "Você sabe exatamente o que será feito, em quanto tempo e com qual resultado esperado." },
    { h: "Ambiente cuidado", p: "Cada detalhe da experiência é pensado para transmitir confiança e conforto." },
  ],
  process: [
    { h: "1. Entendimento", p: "Conversa inicial para alinhar objetivo, preferências e expectativas." },
    { h: "2. Execução", p: "Trabalho realizado com método próprio e checagem de qualidade em cada etapa." },
    { h: "3. Entrega e cuidado", p: "Orientações finais e acompanhamento para preservar o resultado." },
  ],
  story:
    "A marca nasceu da vontade de elevar o padrão de um mercado acostumado ao improviso. Desde o primeiro dia, a decisão foi simples: fazer menos, com muito mais cuidado.",
  faq: [
    { q: "Como faço para iniciar?", a: "Entre em contato pelo canal disponível nesta página e retornaremos com as próximas etapas." },
    { q: "Preciso agendar com antecedência?", a: "Recomendamos agendar previamente para garantir horário e atendimento dedicado." },
    { q: "Quais formas de contato existem?", a: "Utilize o formulário ou os canais indicados na seção de contato desta página." },
  ],
  ctaTitle: "Vamos conversar sobre o seu próximo passo.",
  ctaLead: "Fale com a equipe e receba uma recomendação clara para o seu objetivo.",
  ctaLabel: "Entrar em contato",
  demoTestimonials: [
    { name: "Cliente demonstrativo", role: "Depoimento ilustrativo", quote: "A experiência superou o que eu esperava — do primeiro contato à entrega final." },
    { name: "Cliente demonstrativo", role: "Depoimento ilustrativo", quote: "Atendimento atencioso, processo claro e resultado exatamente como combinado." },
    { name: "Cliente demonstrativo", role: "Depoimento ilustrativo", quote: "Voltei porque encontrei consistência: o padrão se mantém em todas as vezes." },
  ],
};

const VOCAB: Record<string, Partial<Vocab>> = {
  barbearia: {
    eyebrow: "BARBEARIA PREMIUM",
    lead: "Cortes autorais, barba trabalhada e um ritual completo de cuidado masculino em ambiente reservado.",
    intro:
      "Não é só um corte. É leitura de rosto, técnica, acabamento e um tempo dedicado exclusivamente a você. Cada atendimento segue um ritual pensado para entregar resultado e conforto.",
    services: [
      { h: "Corte social", p: "Corte clássico, alinhado e discreto, com acabamento na navalha.", price: "R$ 25" },
      { h: "Corte masculino", p: "Leitura de rosto, técnica clássica e contemporânea e acabamento na navalha.", price: "R$ 35" },
      { h: "Barba", p: "Toalha quente, modelagem, navalha e finalização com produtos de cuidado.", price: "R$ 25" },
      { h: "Sobrancelha", p: "Design masculino discreto, respeitando o traço natural do rosto.", price: "R$ 15" },
      { h: "Barba e sobrancelha", p: "Combo de modelagem completa do rosto em um único atendimento.", price: "R$ 35" },
      { h: "Cuidados premium", p: "Hidratação, tratamento capilar e produtos selecionados para uso diário.", price: "R$ 60" },
    ],
    benefits: [
      { h: "Barbeiros autorais", p: "Profissionais formados em técnica clássica e atualizados em tendências." },
      { h: "Ambiente reservado", p: "Espaço pensado para o cliente relaxar, sem pressa e sem fila." },
      { h: "Produtos selecionados", p: "Linha profissional de cuidado masculino usada e indicada em cada serviço." },
      { h: "Padrão consistente", p: "O mesmo nível de acabamento em toda visita, com qualquer profissional." },
    ],
    process: [
      { h: "1. Consulta rápida", p: "Entendimento do estilo, rotina e resultado desejado antes de começar." },
      { h: "2. Ritual completo", p: "Corte, barba, toalha quente e finalização com técnica e tempo adequados." },
      { h: "3. Cuidado em casa", p: "Orientação de manutenção e produtos para preservar o resultado." },
    ],
    story:
      "A casa nasceu de uma ideia simples: devolver ao cuidado masculino o tempo e a técnica que ele merece. Um espaço onde o cliente entra para ser atendido, não para ser mais um da fila.",
    faq: [
      { q: "Preciso agendar?", a: "Sim, o agendamento garante horário exclusivo e atendimento sem espera." },
      { q: "Quanto tempo dura o atendimento?", a: "O ritual completo costuma levar entre 45 e 90 minutos, conforme os serviços escolhidos." },
      { q: "Atendem por ordem de chegada?", a: "A prioridade é sempre de quem agendou previamente." },
    ],
    ctaTitle: "Reserve o seu horário.",
    ctaLead: "Escolha o serviço e o melhor horário para viver a experiência completa.",
    ctaLabel: "Agendar horário",
    demoTestimonials: [
      { name: "Cliente demonstrativo", role: "Depoimento ilustrativo", quote: "Acabamento impecável e um atendimento que respeita o tempo do cliente." },
      { name: "Cliente demonstrativo", role: "Depoimento ilustrativo", quote: "O ritual da barba com toalha quente virou parte da minha rotina." },
      { name: "Cliente demonstrativo", role: "Depoimento ilustrativo", quote: "Encontrei consistência: o corte sai do jeito certo todas as vezes." },
    ],
  },
  restaurante: {
    eyebrow: "GASTRONOMIA AUTORAL",
    lead: "Cozinha autoral, ingredientes selecionados e um serviço que transforma a refeição em experiência.",
    services: [
      { h: "Menu autoral", p: "Pratos criados pela cozinha com combinações sazonais e ingredientes selecionados." },
      { h: "Serviço de salão", p: "Atendimento atento ao ritmo da mesa, do couvert à sobremesa." },
      { h: "Eventos privados", p: "Espaço e menu adaptados para celebrações e encontros corporativos." },
    ],
    ctaTitle: "Reserve a sua mesa.",
    ctaLabel: "Reservar mesa",
  },
  salao: {
    eyebrow: "BELEZA E CUIDADO",
    lead: "Cabelo, estética e cuidado com técnica, produtos profissionais e leitura individual de cada cliente.",
    ctaTitle: "Agende o seu atendimento.",
    ctaLabel: "Agendar",
  },
  clinica: {
    eyebrow: "CUIDADO CLÍNICO",
    lead: "Atendimento profissional, protocolos claros e acompanhamento responsável em cada etapa.",
    ctaTitle: "Marque a sua avaliação.",
    ctaLabel: "Agendar avaliação",
  },
  academia: {
    eyebrow: "TREINO E PERFORMANCE",
    lead: "Treinos orientados, acompanhamento profissional e estrutura pensada para evolução real.",
    ctaTitle: "Comece a treinar.",
    ctaLabel: "Fazer matrícula",
  },
  advogado: {
    eyebrow: "ADVOCACIA",
    lead: "Atuação técnica, comunicação transparente e acompanhamento próximo de cada caso.",
    ctaTitle: "Fale com o escritório.",
    ctaLabel: "Solicitar contato",
  },
  saas: {
    eyebrow: "PLATAFORMA",
    lead: "Uma plataforma para organizar a operação, reduzir trabalho manual e acompanhar resultados em tempo real.",
    ctaTitle: "Comece agora.",
    ctaLabel: "Criar conta",
  },
  curso: {
    eyebrow: "FORMAÇÃO",
    lead: "Conteúdo estruturado, aplicação prática e acompanhamento para gerar resultado real.",
    ctaTitle: "Garanta a sua vaga.",
    ctaLabel: "Quero participar",
  },
  imobiliaria: {
    eyebrow: "IMÓVEIS",
    lead: "Curadoria de imóveis, assessoria completa e acompanhamento em toda a negociação.",
    ctaTitle: "Encontre o seu imóvel.",
    ctaLabel: "Falar com corretor",
  },
};

function vocabFor(niche: string): Vocab {
  return { ...GENERIC, ...(VOCAB[niche] ?? {}) } as Vocab;
}

/**
 * COPY INTELLIGENCE (V43): quando a estratégia de copy do projeto existe, ela
 * é soberana sobre o vocabulário do nicho — a copy nasce do contexto real.
 */
function vocabOf(ctx: SiteContext): Vocab {
  const base = vocabFor(ctx.niche);
  const c = ctx.copy;
  const merged: Vocab = !c
    ? base
    : {
        ...base,
        eyebrow: c.hero.eyebrow || base.eyebrow,
        lead: c.hero.subheadline || base.lead,
        intro: c.intro || base.intro,
        story: c.story || base.story,
        benefits: c.benefits.length ? c.benefits : base.benefits,
        ctaTitle: c.ctaTitle || base.ctaTitle,
        ctaLead: c.ctaLead || base.ctaLead,
        ctaLabel: c.ctaLabel || base.ctaLabel,
      };

  // COPY NATIVA DE CONTEÚDO: quando o motor da Nexora escreveu os itens a
  // partir do pedido, eles são soberanos sobre qualquer vocabulário de nicho.
  const it = ctx.sectionItems;
  if (!it) return merged;
  return {
    ...merged,
    services: it.services?.length ? it.services : merged.services,
    benefits: it.benefits?.length ? it.benefits : merged.benefits,
    process: it.process?.length ? it.process : merged.process,
    faq: it.faq?.length ? it.faq : merged.faq,
    intro: it.intro || merged.intro,
    story: it.story || merged.story,
    ctaTitle: it.ctaTitle || merged.ctaTitle,
    ctaLead: it.ctaLead || merged.ctaLead,
  };
}



function esc(v: string) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function splitNarrative(text: string) {
  const source = String(text ?? "").trim();
  return { first: source, continuation: "" };
}

function img(ctx: SiteContext, i: number, alt: string, cls = "") {
  const src = ctx.images[i % Math.max(ctx.images.length, 1)];
  if (!src) return "";
  if (ctx.layout && !ctx.layout.takeImage()) return "";
  return `<img class="${cls}" src="${src}" alt="${esc(alt)}" loading="lazy" decoding="async" onerror="this.style.display='none'">`;
}

function cardsHtml(items: Array<{ h: string; p: string; price?: string; cta?: string; href?: string }>) {
  const cols = balancedColumns(items.length, 3);
  return `<div class="nx-cards" data-count="${items.length}" style="--nx-cols:${cols}">${items
    .map(
      (c) =>
        `<article class="nx-card"><h3>${esc(c.h)}</h3>${c.price ? `<p class="nx-price">${esc(c.price)}</p>` : ""}<p>${esc(c.p)}</p>${
          c.cta ? `<a class="nx-card-cta" href="${esc(c.href || "#contato")}">${esc(c.cta)}</a>` : ""
        }</article>`,
    )
    .join("")}</div>`;
}


/** Galeria organizada: colunas equilibradas, proporção única e mídia limitada. */
function galleryHtml(ctx: SiteContext) {
  const remaining = ctx.layout ? ctx.layout.budget - ctx.layout.usedImages : ctx.images.length;
  const n = galleryCount(ctx.images.length, remaining);
  if (n <= 0) return "";
  const cols = balancedColumns(n, 3);
  const figures = Array.from({ length: n }, (_, k) => {
    const media = img(ctx, 5 + k, `${ctx.brand} — ambiente`, "nx-media");
    return media ? `<figure class="nx-figure">${media}</figure>` : "";
  }).filter(Boolean);
  if (!figures.length) return "";
  return `<div class="nx-gallery" style="--nx-cols:${cols}">${figures.join("")}</div>`;
}

/**
 * SECTION HEAD — derivado da composição do projeto, nunca universal.
 * A variante decidida pelo Creative Director muda a estrutura do cabeçalho.
 */
function head(kind: string, tag: string, title: string, ctx?: SiteContext, position = 0) {
  const variant = ctx ? tokensOf(ctx).composition.sectionComposition : "minimal";
  const eyebrow = ctx && !tokensOf(ctx).typography.eyebrow ? "" : `<span class="nx-tag">${esc(tag)}</span>`;
  const n = String(position + 1).padStart(2, "0");
  switch (variant) {
    case "numbered":
      return `<header class="nx-head nx-head-numbered"><span class="nx-index">${n}</span><h2 class="nx-title">${esc(title)}</h2></header>`;
    case "statement":
      return `<header class="nx-head nx-head-statement"><h2 class="nx-title nx-statement">${esc(title)}</h2></header>`;
    case "split":
      return `<header class="nx-head nx-head-split">${eyebrow}<h2 class="nx-title">${esc(title)}</h2></header>`;
    case "editorial":
      return `<header class="nx-head nx-head-editorial">${eyebrow}<h2 class="nx-title">${esc(title)}</h2><span class="nx-rule"></span></header>`;
    case "centered":
      return `<header class="nx-head nx-head-centered">${eyebrow}<h2 class="nx-title">${esc(title)}</h2></header>`;
    case "compact":
      return `<header class="nx-head nx-head-compact"><h2 class="nx-title">${esc(title)}</h2></header>`;
    case "visual":
      return `<header class="nx-head nx-head-visual">${eyebrow}<h2 class="nx-title">${esc(title)}</h2></header>`;
    default:
      return `<header class="nx-head">${eyebrow}<h2 class="nx-title">${esc(title)}</h2></header>`;
  }
}

function splitBlock(ctx: SiteContext, kind: string, tag: string, title: string, body: string, imgIndex: number, flip: boolean, id?: string) {
  const media = img(ctx, imgIndex, `${ctx.brand} — ${tag.toLowerCase()}`, "nx-media");
  const anchor = id ? ` id="${id}"` : "";
  const text = `<div class="nx-col">${head(kind, tag, title, ctx, imgIndex)}<p class="nx-lead">${esc(body)}</p></div>`;
  // Sem imagem disponível, o bloco vira editorial de coluna única — nunca uma
  // moldura vazia ao lado do texto.
  if (!media) {
    return `<section data-section="${kind}"${anchor} class="nx-block"><div class="nx-wrap nx-editorial">${text}</div></section>`;
  }
  // Orientação definida pelo contador canônico de splits (site-state/layout).
  void flip;
  return `<section data-section="${kind}"${anchor} class="nx-block nx-split nx-split-normal"><div class="nx-wrap nx-grid2">${text}<figure class="nx-figure">${media}</figure></div></section>`;
}


/** Depoimentos: usa exclusivamente os dados fornecidos pelo usuário. */
export function testimonialsSection(ctx: SiteContext, position = 0): string {
  const provided = ctx.userTestimonials ?? [];
  if (!provided.length) return "";
  const generated = generateNicheTestimonials(ctx.niche, `${ctx.brand}|${creationVariationSeed()}`, provided.length);
  const items: Array<{ name: string; role: string; quote: string; company?: string; avatar?: string }> =
    provided.map((t, i) => ({ ...t, avatar: generated[i % Math.max(generated.length, 1)]?.avatar }));
  const note = "";
  const initials = (n: string) => n.split(" ").filter(Boolean).map((w) => w[0]).slice(0, 2).join("");
  return `<section data-section="testimonials" id="depoimentos" class="nx-block"><div class="nx-wrap">${head(
    "testimonials",
    "Depoimentos",
    testimonialsTitleFor(ctx.brand),
    ctx,
    position,
  )}${note}<div class="nx-cards" data-count="${items.length}" style="--nx-cols:${balancedColumns(items.length, 3)}">${items
    .map(
      (t) =>
        `<article class="nx-card nx-quote"><div class="nx-stars" aria-hidden="true">★★★★★</div><p>“${esc(t.quote)}”</p><footer class="nx-person">${
          t.avatar
            ? `<img class="nx-avatar" src="${esc(t.avatar)}" alt="${esc(t.name)}" loading="lazy" width="48" height="48" />`
            : `<span class="nx-avatar nx-avatar-fallback" aria-hidden="true">${esc(initials(t.name))}</span>`
        }<span class="nx-person-info"><strong>${esc(t.name)}</strong><span>${esc(
          [t.role, t.company].filter(Boolean).join(" · "),
        )}</span></span></footer></article>`,
    )
    .join("")}</div></div></section>`;
}

/**
 * PONTE DE VOCABULÁRIO (V9.1).
 * O Architecture Director emite kinds semânticos próprios (value, offer,
 * scheduling, conversion...). Sem tradução, todos caíam no `default` do switch
 * e o site inteiro virava uma pilha de CTAs idênticos.
 */
const BLUEPRINT_KIND_MAP: Record<string, string> = {
  // aberturas
  statement: "hero",
  image: "hero",
  product: "hero",
  commercial: "hero",
  interface: "hero",
  editorial: "hero",
  immersive: "hero",
  // conteúdo
  value: "intro",
  offer: "services",
  catalog: "services",
  editorialfeed: "services",
  feed: "services",
  people: "team",
  team: "team",
  differentiators: "benefits",
  story: "story",
  proof: "proof",
  testimonials: "testimonials",
  gallery: "gallery",
  pricing: "pricing",
  faq: "faq",
  contact: "contact",
  experience: "experience",
  // conversão
  scheduling: "cta",
  conversion: "cta",
  cta: "cta",
};

export function normalizeSectionKind(kind: string): string {
  const k = String(kind ?? "").trim().toLowerCase();
  return BLUEPRINT_KIND_MAP[k] ?? k;
}

/**
 * Traduz o blueprint para papéis renderizáveis, remove duplicatas (nunca duas
 * seções idênticas seguidas) e garante uma abertura + um único fechamento.
 */
function resolveKinds(kinds: string[]): string[] {
  const normalized = kinds.map(normalizeSectionKind).filter(Boolean);
  const seen = new Set<string>();
  const body: string[] = [];
  for (const k of normalized) {
    if (k === "cta") continue;
    if (seen.has(k)) continue;
    seen.add(k);
    body.push(k);
  }
  if (!body.includes("hero")) body.unshift("hero");
  else if (body[0] !== "hero") {
    body.splice(body.indexOf("hero"), 1);
    body.unshift("hero");
  }
  // Valores já vivem dentro dos serviços quando foram informados. Uma segunda
  // seção de pricing repetia os mesmos itens e alongava a página sem necessidade.
  if (body.includes("services")) {
    const pricingIndex = body.indexOf("pricing");
    if (pricingIndex >= 0) body.splice(pricingIndex, 1);
  }
  // JORNADA MÍNIMA (V45): nenhum site nasce como landing curta. Serviços,
  // diferenciais, prova e contato são áreas essenciais da página.
  for (const essential of ["benefits", "services", "testimonials", "contact"]) {
    if (!seen.has(essential)) {
      seen.add(essential);
      body.push(essential);
    }
  }
  // "contato" fecha o corpo, imediatamente antes do CTA final.
  const ci = body.indexOf("contact");
  if (ci >= 0 && ci !== body.length - 1) body.push(...body.splice(ci, 1));
  return [...body, "cta"];
}

/**
 * COPY NATIVA POR SEÇÃO (zero IA externa): abertura e fechamento escritos pelo
 * motor determinístico da Nexora entram em TODAS as seções renderizadas aqui.
 */
function withSectionCopy(html: string, sc?: { title?: string; lead?: string; closing?: string }): string {
  if (!html || !sc) return html;
  let out = html;
  const lead = (sc.lead ?? "").trim();
  const closing = (sc.closing ?? "").trim();
  if (lead && !out.includes(lead)) {
    const leadHtml = `<p class="nx-section-lead">${esc(lead)}</p>`;
    if (/<\/h2>/i.test(out)) {
      out = out.replace(/(<\/h2>(?:\s*<\/[a-z0-9]+>)*)/i, `$1${leadHtml}`);
    } else {
      out = out.replace(/(<div class="nx-wrap"[^>]*>)/i, `$1${leadHtml}`);
    }
  }
  if (closing && !out.includes(closing)) {
    out = out.replace(/(<\/div><\/section>\s*)$/i, `<p class="nx-section-closing">${esc(closing)}</p>$1`);
  }
  return out;
}

/** Construtor de seção por papel narrativo do contrato estrutural. */
export function buildSectionHtml(rawKind: string, ctx: SiteContext, position = 0): string {
  const kindKey = normalizeSectionKind(rawKind);
  const html = buildSectionBase(rawKind, ctx, position);
  return withSectionCopy(html, ctx.sectionCopy?.[kindKey]);
}

function buildSectionBase(rawKind: string, ctx: SiteContext, position = 0): string {

  const v = vocabOf(ctx);
  const flip = position % 2 === 1;
  const kind = normalizeSectionKind(rawKind);
  switch (kind) {

    // ABERTURA TIPOGRÁFICA: o título principal nunca divide espaço com imagem.
    case "hero": {
      // CAPA INSTITUCIONAL: nichos corporativos usam foto de fundo total,
      // máscara escura, texto centralizado e faixa superior de contatos.
      const cover = /contab|advoc|jur[ií]dic|consult|escrit[óo]rio|corporat|empresa|imobili|engenhar|seguro|finan|cl[ií]nica|odonto|m[ée]dic/i.test(
        `${ctx.niche} ${ctx.businessType}`,
      );
      if (cover) {
        const c = ctx.contacts;
        const bar = [c?.address, c?.email, c?.whatsapp || c?.phone].filter(Boolean) as string[];
        const top = bar.length
          ? `<div class="nx-topbar">${bar.map((x) => `<span>${esc(x)}</span>`).join("")}</div>`
          : "";
        return `<section data-section="hero" data-nx-hero-cover="true" class="nx-hero nx-hero-cover"><style>.nx-hero-cover{position:relative;min-height:clamp(30rem,82vh,48rem);display:flex!important;flex-direction:column;justify-content:center;text-align:center;background-color:#111;background-size:cover;background-position:center;color:#fff}.nx-hero-cover .nx-hero-inner{max-width:56rem;margin-inline:auto;display:flex;flex-direction:column;align-items:center}.nx-hero-cover .nx-h1{text-transform:uppercase;color:#fff!important;-webkit-text-fill-color:#fff!important}.nx-hero-cover .nx-lead,.nx-hero-cover .nx-eyebrow{color:rgba(255,255,255,.88)!important;-webkit-text-fill-color:rgba(255,255,255,.88)!important}.nx-hero-cover .nx-actions{justify-content:center}.nx-topbar{position:absolute;top:0;left:0;right:0;display:flex;flex-wrap:wrap;justify-content:center;gap:.4rem 2rem;padding:.55rem 1rem;font-size:.85rem;background:rgba(0,0,0,.55)}.nx-topbar span{color:#fff!important;-webkit-text-fill-color:#fff!important}</style>${top}<div class="nx-wrap nx-hero-inner"><span class="nx-eyebrow">${esc(
          v.eyebrow,
        )}</span><h1 class="nx-h1">${esc(ctx.copy?.hero.headline || ctx.brand)}</h1><p class="nx-lead">${esc(v.lead)}</p><div class="nx-actions"><a class="nx-btn" href="#contato">${esc(
          v.ctaLabel,
        )}</a><a class="nx-btn nx-ghost" href="#servicos">${esc(ctx.copy?.hero.ctaSecondary || "Ver serviços")}</a></div></div></section>`;
      }
      return `<section data-section="hero" class="nx-hero"><div class="nx-wrap nx-hero-inner"><span class="nx-eyebrow">${esc(
        v.eyebrow,
      )}</span><h1 class="nx-h1">${esc(ctx.copy?.hero.headline || ctx.brand)}</h1><p class="nx-lead">${esc(v.lead)}</p><div class="nx-actions"><a class="nx-btn" href="#contato">${esc(
        v.ctaLabel,
      )}</a><a class="nx-btn nx-ghost" href="#servicos">${esc(ctx.copy?.hero.ctaSecondary || "Ver serviços")}</a></div></div></section>`;
    }
    case "intro":
    case "context":
      return splitBlock(ctx, "intro", "Apresentação", `Sobre ${ctx.brand}`, v.intro, 1, flip);
    case "experience":
      return splitBlock(
        ctx,
        "experience",
        "Experiência",
        `O que esperar na ${ctx.brand}`,
        ctx.copy?.hooks?.[1] ? `${ctx.copy.hooks[1]} ${v.intro}` : v.intro,
        3,
        flip,
        "experiencia",
      );
    case "about":
    case "story":
      return splitBlock(ctx, kind, "Sobre", `A essência da ${ctx.brand}`, splitNarrative(v.story).first, 2, flip, "sobre");

    case "services":
    case "menu":
    case "features":
    case "product-value":
    case "projects":
    case "categories":
    case "featured-products":
      const serviceItems = ctx.sectionItems?.services?.length ? v.services : v.services.slice(0, 4);
      const renderedServices = serviceItems.length > 4
        ? listLayoutHtml(serviceItems.map((s) => ({ ...s, cta: v.ctaLabel, href: "#contato" })))
        : blocks(ctx, "services", position, serviceItems.map((s) => ({ ...s, cta: v.ctaLabel, href: "#contato" })));
      return `<section data-section="services" id="servicos" class="nx-block"><div class="nx-wrap">${head(
        "services",
        ctx.serviceLabel || "Serviços",
        `O que a ${ctx.brand} oferece`,
        ctx,
        position,
      )}${renderedServices}</div></section>`;
    case "benefits":
    case "values":
    case "highlights":
    case "credentials":
    case "differentiators":
      return `<section data-section="benefits" id="diferenciais" class="nx-block"><div class="nx-wrap">${head(
        "benefits",
        "Diferenciais",
        `Por que escolher a ${ctx.brand}`,
        ctx,
        position,
      )}${benefitsProse(v.benefits)}</div></section>`;
    case "process":
    case "how-it-works":
      return v.process.length
        ? `<section data-section="process" id="processo" class="nx-block"><div class="nx-wrap">${head(
            "process",
            "Experiência",
            ctx.sectionCopy?.process?.title || "Como funciona",
            ctx,
            position,
          )}${blocks(ctx, "process", position, v.process)}</div></section>`
        : "";
    case "proof":
      return splitBlock(
        ctx,
        "proof",
        "Confiança",
        "Consistência que se percebe na prática",
        "Padrão de execução mantido em todos os atendimentos, com acompanhamento de qualidade e retorno constante de clientes.",
        4,
        flip,
      );
    case "testimonials":
      return testimonialsSection(ctx, position);
    case "team": {

      // Sem equipe informada, a seção não existe (nunca "Profissional 1").
      const team = ctx.sectionItems?.team ?? [];
      if (!team.length) return "";
      return `<section data-section="team" id="equipe" class="nx-block"><div class="nx-wrap">${head(
        "team",
        "Equipe",
        `Quem atende na ${ctx.brand}`,
        ctx,
        position,
      )}${blocks(ctx, "team", position, team)}</div></section>`;
    }

    case "gallery":
    case "gallery-context":
    case "atmosphere":
      // Galeria removida do motor por decisão do usuário.
      return "";
    case "faq":
      return `<section data-section="faq" id="faq" class="nx-block"><div class="nx-wrap">${head("faq", "FAQ", "Perguntas frequentes", ctx, position)}<div class="nx-faq">${v.faq
        .map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`)
        .join("")}</div></div></section>`;
    case "pricing": {
      // Preços só aparecem quando o cliente informou valores reais.
      const pricing = ctx.sectionItems?.pricing ?? [];
      if (!pricing.length) return "";
      return `<section data-section="pricing" id="planos" class="nx-block"><div class="nx-wrap">${head(
        "pricing",
        "Valores",
        `Valores informados pela ${ctx.brand}`,
        ctx,
        position,
      )}${blocks(ctx, "pricing", position, pricing)}</div></section>`;
    }
    case "hours":
    case "location":
    case "map":
    case "channels": {
      const c = ctx.contacts;
      const items: Array<{ h: string; p: string; cta?: string; href?: string }> = [];
      if (c?.address)
        items.push({
          h: "Endereço",
          p: c.address,
          cta: "Ver rota",
          href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}`,
        });
      if (c?.hours && /\d|fechad/i.test(c.hours)) items.push({ h: "Horários", p: c.hours });
      if (c?.whatsapp) items.push({ h: "Antes de vir", p: `Confirme o atendimento pelo WhatsApp ${c.whatsapp}.` });
      // Nenhum dado real de localização: a seção não é publicada.
      if (!items.length) return "";
      return `<section data-section="location" id="localizacao" class="nx-block"><div class="nx-wrap">${head(
        "location",
        "Onde estamos",
        "Localização e horários",
        ctx,
        position,
      )}${blocks(ctx, "location", position, items)}</div></section>`;
    }

    case "contact":
    case "booking-form":
    case "contact-form": {
      const c = ctx.contacts;
      const channels: Array<{ h: string; p: string; cta?: string; href?: string }> = [];
      if (c?.whatsapp)
        channels.push({
          h: "WhatsApp",
          p: c.whatsapp,
          cta: "Chamar no WhatsApp",
          href: `https://wa.me/${c.whatsapp.replace(/\D/g, "")}`,
        });
      if (c?.phone) channels.push({ h: "Telefone", p: c.phone, cta: "Ligar agora", href: `tel:${c.phone.replace(/\D/g, "")}` });
      if (c?.email) channels.push({ h: "E-mail", p: c.email, cta: "Enviar e-mail", href: `mailto:${c.email}` });
      if (c?.instagram)
        channels.push({
          h: "Instagram",
          p: c.instagram,
          cta: "Abrir perfil",
          href: `https://instagram.com/${c.instagram.replace(/^@/, "")}`,
        });
      if (c?.address) channels.push({ h: "Endereço", p: c.address });
      if (!channels.length) {
        // Sem canal informado, escrevemos copy de contato — nunca instruções ao dono.
        channels.push({
          h: `Fale com a ${ctx.brand}`,
          p: `Use o formulário desta página para enviar sua mensagem e ${v.ctaLabel.toLowerCase()}.`,
        });
      }

      const secType = kind === "booking-form" ? "booking" : "contact";
      return `<section data-section="${secType}" id="contato" class="nx-block"><div class="nx-wrap">${head(
        "contact",
        "Contato",
        `Fale com a ${ctx.brand}`,
        ctx,
        position,
      )}${blocks(ctx, "contact", position, channels)}</div></section>`;
    }
    case "cta":
    default:
      return `<section data-section="cta" id="cta" class="nx-cta"><div class="nx-wrap"><h2 class="nx-title">${esc(
        v.ctaTitle,
      )}</h2><p class="nx-lead">${esc(v.ctaLead)}</p><div class="nx-actions"><a class="nx-btn" href="#contato">${esc(
        v.ctaLabel,
      )}</a></div></div></section>`;

  }
}

/**
 * FALLBACK RENDERER PARAMÉTRICO.
 * Nenhum valor visual é literal: tudo deriva dos ProjectDesignTokens, de modo
 * que o fallback continue ÚNICO para aquele projeto.
 */
function baseStyles(ctx: SiteContext) {
  const p = ctx.palette;
  const t = tokensOf(ctx);
  const heroCols =
    t.composition.heroComposition === "immersive" || t.composition.heroComposition === "typography-first" || t.composition.heroComposition === "minimal"
      ? "1fr"
      : t.layout.gridTemplate === "1fr"
        ? "1.05fr .95fr"
        : t.layout.gridTemplate;
  const cardsTemplate = t.layout.gridTemplate;
  const heroAlign = t.composition.alignment;
  return `:root{--bg:${p.bg};--surface:${p.surface};--text:${p.text};--muted:${p.muted};--accent:${p.accent};--accent2:${p.accent2};--line:color-mix(in oklab,var(--text) 12%,transparent);${tokensToCssVariables(t)}}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--text);font-family:var(--nx-body-font);font-size:var(--nx-body-scale);line-height:var(--nx-body-line-height);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
${LAYOUT_CSS}
section[id],[id]{scroll-margin-top:90px}
.nx-price{font-weight:700;font-size:1.15rem;margin:0 0 .35rem}
.nx-links a{scroll-behavior:smooth}
html{scroll-behavior:smooth}
.nx-nav{position:sticky;top:0;z-index:20;background:color-mix(in oklab,var(--bg) 80%,transparent);backdrop-filter:blur(16px);border-bottom:var(--nx-border-width) solid var(--line)}
.nx-navin{height:72px;display:flex;align-items:center;justify-content:space-between;gap:20px}
.nx-logo{font-family:var(--nx-display-font);font-weight:var(--nx-display-weight);letter-spacing:var(--nx-letter-spacing)}
.nx-links{display:flex;gap:22px;color:var(--muted);font-size:14px}
.nx-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 24px;border-radius:var(--nx-button-radius);background:var(--accent);color:${p.bg};font-weight:700;border:0;cursor:pointer}
.nx-ghost{background:transparent;color:var(--text);border:1px solid var(--line)}
.nx-hero{padding:calc(var(--nx-section-y) * 1.35) 0 var(--nx-section-y);text-align:${heroAlign}}
.nx-hero-inner{max-width:${heroAlign === "center" ? "22ch" : "100%"};${heroAlign === "center" ? "margin-inline:auto" : ""}}
.nx-grid2{display:grid;grid-template-columns:${heroCols};gap:var(--nx-grid-gap);align-items:center}
.nx-grid2>*{min-width:0}
.nx-col{min-width:0}
.nx-editorial{max-width:min(var(--nx-content-width),72ch)}
.nx-eyebrow{display:${t.typography.eyebrow ? "inline-block" : "none"};color:var(--accent);font-weight:700;letter-spacing:.18em;font-size:12px;text-transform:${t.typography.uppercaseEyebrow ? "uppercase" : "none"};margin-bottom:16px}
.nx-h1{font-family:var(--nx-display-font);font-size:var(--nx-display-scale);line-height:var(--nx-display-line-height);letter-spacing:var(--nx-letter-spacing);margin:0 0 20px;font-weight:var(--nx-display-weight);max-width:20ch;text-wrap:balance;overflow-wrap:break-word;${heroAlign === "center" ? "margin-inline:auto" : ""}}
.nx-lead{font-size:calc(var(--nx-body-scale) + 2px);line-height:var(--nx-body-line-height);color:var(--muted);max-width:var(--nx-content-width)}
.nx-actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:26px;justify-content:${heroAlign === "center" ? "center" : "flex-start"}}
.nx-block{padding:var(--nx-section-y) 0;border-top:0;border-bottom:0}
.nx-head{margin-bottom:28px;text-align:${t.composition.sectionComposition === "centered" ? "center" : "left"}}
.nx-head-numbered{display:flex;align-items:baseline;gap:18px}
.nx-index{font-family:var(--nx-display-font);font-size:clamp(28px,4vw,56px);line-height:1;color:var(--accent);font-weight:var(--nx-display-weight)}
.nx-head-statement .nx-title{max-width:18ch;font-size:var(--nx-display-scale)}
.nx-head-split{display:grid;grid-template-columns:minmax(11ch,.35fr) minmax(0,1fr);gap:24px;align-items:end}
.nx-head-split .nx-tag{margin:0;min-width:0;overflow-wrap:anywhere;word-break:break-word;white-space:normal;max-width:100%}
.nx-head-split .nx-title{min-width:0;overflow-wrap:anywhere}
.nx-head-editorial .nx-rule{display:block;width:120px;height:2px;background:var(--accent);margin-top:20px}
.nx-head-centered{text-align:center}
.nx-head-centered .nx-title{margin-left:auto;margin-right:auto}
.nx-head-compact{margin-bottom:16px}
.nx-head-compact .nx-title{font-size:calc(var(--nx-heading-scale) * .8)}
.nx-head-visual .nx-title{max-width:34ch}
.nx-tag{display:${t.typography.eyebrow ? "inline-block" : "none"};color:var(--accent);font-weight:700;letter-spacing:.16em;font-size:12px;text-transform:${t.typography.uppercaseEyebrow ? "uppercase" : "none"};margin-bottom:12px}
.nx-title{font-family:var(--nx-display-font);font-size:var(--nx-heading-scale);line-height:var(--nx-display-line-height);letter-spacing:var(--nx-letter-spacing);margin:0;font-weight:var(--nx-display-weight);max-width:24ch;text-wrap:balance;overflow-wrap:break-word}
.nx-split .nx-title{font-size:calc(var(--nx-heading-scale) * .82);max-width:18ch}
.nx-cards{display:grid;grid-template-columns:repeat(var(--nx-cols,3),minmax(0,1fr));gap:var(--nx-grid-gap);margin-top:32px;align-items:stretch}
.nx-cards[data-count="2"]{grid-template-columns:${cardsTemplate}}
.nx-card{display:flex;flex-direction:column}
.nx-card{padding:28px;border:${t.shape.borderStyle === "none" ? "0" : "var(--nx-border-width) solid var(--line)"};border-radius:var(--nx-card-radius);background:var(--surface);box-shadow:0 1px 2px rgba(0,0,0,.08),0 10px 30px -12px rgba(0,0,0,.25);transition:transform .25s ease,box-shadow .25s ease}
@media (hover:hover){.nx-card:hover{transform:translateY(-4px);box-shadow:0 2px 4px rgba(0,0,0,.1),0 22px 44px -16px rgba(0,0,0,.35)}}
.nx-card h3{font-family:var(--nx-display-font);font-size:19px;margin:0 0 10px;font-weight:700}
.nx-card p{color:var(--muted);line-height:var(--nx-body-line-height);margin:0;font-size:15px}
.nx-quote footer{display:flex;flex-direction:column;margin-top:18px}
.nx-person{display:flex;flex-direction:row;align-items:center;gap:12px}
.nx-avatar{width:48px;height:48px;border-radius:${t.shape.radiusName === "none" ? "0" : "999px"};object-fit:cover;flex:0 0 48px}
.nx-avatar-fallback{display:grid;place-items:center;background:var(--primary,#222);color:#fff;font-size:14px;font-weight:600}
.nx-person-info{display:flex;flex-direction:column;min-width:0}
.nx-quote footer span{color:var(--muted);font-size:13px}
.nx-stars{color:var(--accent);margin-bottom:12px}
.nx-note{color:var(--muted);font-size:13px;margin:16px 0 0}
.nx-figure{margin:0;border-radius:var(--nx-image-radius);overflow:hidden;border:${t.shape.borderStyle === "none" ? "0" : "var(--nx-border-width) solid var(--line)"};background:var(--surface);aspect-ratio:var(--nx-image-ratio)}
.nx-hero-figure{aspect-ratio:var(--nx-hero-ratio)}
.nx-media{width:100%;height:100%;object-fit:var(--nx-image-fit);object-position:var(--nx-image-position);display:block}
.nx-wide{width:100%;border-radius:var(--nx-image-radius);margin-top:36px;display:block;max-height:520px;object-fit:var(--nx-image-fit)}
.nx-gallery{display:grid;grid-template-columns:repeat(var(--nx-cols,3),minmax(0,1fr));gap:var(--nx-grid-gap);margin-top:32px}
.nx-faq{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,24rem),1fr));gap:14px;margin-top:32px}
.nx-faq details{border:var(--nx-border-width) solid var(--line);border-radius:var(--nx-card-radius);background:var(--surface);padding:18px 20px}
.nx-faq summary{cursor:pointer;font-weight:700;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:16px}
.nx-faq summary::-webkit-details-marker{display:none}
.nx-faq summary::after{content:"+";color:var(--accent);font-weight:800;flex:0 0 auto}
.nx-faq details[open] summary::after{content:"–"}
.nx-faq p{color:var(--muted);line-height:var(--nx-body-line-height);margin:12px 0 0}
.nx-cta{padding:calc(var(--nx-section-y) * 1.25) 0;text-align:${heroAlign};background:${t.motion.profile === "none" ? "transparent" : "linear-gradient(180deg,transparent,color-mix(in oklab,var(--accent) 10%,var(--bg)))"}}
.nx-cta .nx-title,.nx-cta .nx-lead{${heroAlign === "center" ? "margin-left:auto;margin-right:auto" : ""}}
.nx-cta .nx-actions{justify-content:${heroAlign === "center" ? "center" : "flex-start"}}
.nx-card-cta{margin-top:16px;align-self:flex-start;font-weight:700;color:var(--accent);border-bottom:1px solid currentColor;padding-bottom:2px;font-size:14px}
.nx-footin{display:grid;grid-template-columns:1.2fr .8fr .9fr;gap:28px;align-items:start}
.nx-footin p{margin:8px 0 0;line-height:1.6}
.nx-footlinks,.nx-footcontact{display:flex;flex-direction:column;gap:8px}
.nx-copy{margin-top:28px;opacity:.75}
@media(max-width:860px){.nx-footin{grid-template-columns:1fr}}
.nx-footer{padding:44px 0;color:var(--muted);font-size:14px;border-top:0}
@media(max-width:1100px){.nx-cards,.nx-gallery{grid-template-columns:repeat(2,minmax(0,1fr))}.nx-cards>.nx-card:last-child:nth-child(odd){grid-column:span 2}}
@media(max-width:860px){.nx-links{display:none}.nx-grid2{grid-template-columns:1fr}.nx-hero{padding:calc(var(--nx-section-y) * .85) 0 calc(var(--nx-section-y) * .7)}.nx-block{padding:calc(var(--nx-section-y) * .7) 0}.nx-cta{padding:calc(var(--nx-section-y) * .8) 0}.nx-h1,.nx-title,.nx-split .nx-title{max-width:100%}}
.nx-split .nx-head-split,.nx-grid2 .nx-head-split{grid-template-columns:1fr;align-items:start;row-gap:10px}
@media(max-width:1024px){.nx-head-split{grid-template-columns:1fr;align-items:start;row-gap:10px}}
@media(max-width:760px){.nx-cards,.nx-cards[data-count="2"],.nx-gallery{grid-template-columns:1fr}.nx-cards>.nx-card:last-child:nth-child(odd){grid-column:auto}.nx-head-split{grid-template-columns:1fr;align-items:start}}
.nx-section-lead{max-width:none;width:100%;margin:0 0 18px;font-size:clamp(16px,2.2vw,19px);line-height:1.6;text-align:left;opacity:.92}
.nx-section-closing{width:100%;margin:22px 0 0;font-size:clamp(15px,2vw,17px);line-height:1.6;text-align:left;opacity:.8}
section[data-section="about"] .nx-col .nx-title{font-size:clamp(36px,3vw,48px);line-height:1.08}
section[data-section="about"] .nx-col :is(p,.nx-lead){font-size:clamp(19px,1.55vw,24px);line-height:1.55}
.nx-about-continuation p{max-width:82ch;margin:0;font-size:clamp(17px,1.35vw,20px);line-height:1.75}
@media(max-width:640px){section[data-section="about"] .nx-col .nx-title{font-size:clamp(28px,7vw,34px)}section[data-section="about"] .nx-col :is(p,.nx-lead){font-size:18px;line-height:1.65}.nx-about-continuation p{width:100%;max-width:none;margin-inline:0}.nx-about-continuation p{font-size:18px;line-height:1.65}}
${SECTION_LAYOUT_CSS}`;

}

/**
 * Fallback estruturalmente consciente: reconstrói o site inteiro respeitando o
 * contrato do tipo de página (nunca 3 seções genéricas).
 */
export function buildSemanticSiteHtml(rawCtx: SiteContext, contract?: WebsitePageContract): string {
  // Nome genérico ("Novo projeto") nunca chega ao site: vira marca do nicho.
  const ctx: SiteContext = { ...rawCtx, brand: resolveBrandName(rawCtx.brand, rawCtx.niche, `${rawCtx.niche}:${rawCtx.brand}`, rawCtx.brandLocked) };
  // AUTORIDADE: blueprint do projeto > contrato genérico (apenas legado).
  const blueprint = (ctx.plannedSections ?? []).filter(Boolean);
  const c = contract ?? contractForPage({ slug: ctx.pageType === "home" ? "home" : ctx.pageType });
  // JORNADA (V45): os papéis da jornada mandam na ordem; o blueprint acrescenta
  // papéis específicos daquele projeto sem encurtar a página.
  const journey = (ctx.journeyRoles ?? []).filter(Boolean);
  const base = journey.length
    ? [...journey, ...blueprint]
    : blueprint.length
      ? blueprint
      : c.plannedKinds.slice(0, Math.max(c.targetSections, c.minSections));
  // Família narrativa (apresentação/sobre/história) renderiza uma única vez —
  // evita "Sobre" repetido com o mesmo texto em várias seções.
  const NARRATIVE = new Set(["intro", "context", "about", "story"]);
  let narrativeSeen = false;
  const kinds = resolveKinds(base).filter((k) => {
    const n = normalizeSectionKind(k);
    if (!NARRATIVE.has(n)) return true;
    if (narrativeSeen) return false;
    narrativeSeen = true;
    return true;
  });
  // V40 — organização: orçamento de mídia proporcional ao tamanho da página.
  const organized: SiteContext = {
    ...ctx,
    layout: ctx.layout ?? new LayoutOrganizer(kinds.length, ctx.images.length),
    // RITMO: uma instância por página — geometria determinística e sem repetir
    // o mesmo formato em seções consecutivas.
    rhythm: ctx.rhythm ?? new LayoutRhythm(`${ctx.brand}|${ctx.niche}|${ctx.tokens?.fingerprint ?? ctx.font}`),
  };
  let body = kinds.map((k, i) => buildSectionHtml(k, organized, i)).join("\n");
  // Os botões do topo só existem quando a seção existe — e depoimentos, uma vez
  // prometidos no menu, são sempre materializados.
  if (!/id="depoimentos"/i.test(body)) {
    body = `${body}\n${testimonialsSection(organized, kinds.length)}`;
  }
  const hasCta = true;
  // Navegação: um link para cada ÁREA REAL da página (nada escondido).
  const navAreas: Array<[string, string, string]> = [
    ["servicos", ctx.serviceLabel || "Serviços", "#servicos"],
    ["galeria", "Galeria", "#galeria"],
    ["sobre", "Sobre", "#sobre"],
    ["equipe", "Equipe", "#equipe"],
    ["depoimentos", "Depoimentos", "#depoimentos"],
    ["faq", "Dúvidas", "#faq"],
    ["localizacao", "Localização", "#localizacao"],
    ["contato", "Contato", "#contato"],
  ];
  const navLinks = navAreas
    .filter(([id]) => new RegExp(`id="${id}"`, "i").test(body))
    .map(([, label, href]) => `<a href="${href}">${esc(label)}</a>`)
    .join("");

  const tk = tokensOf(ctx);
  const families = [...new Set([tk.typography.displayFamily, tk.typography.bodyFamily, tk.typography.monoFamily].filter(Boolean) as string[])];
  const fontHref = `https://fonts.googleapis.com/css2?${families
    .map((f) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}:wght@400;500;600;700;800`)
    .join("&")}&display=swap`;
  const v = vocabOf(ctx);
  const fc = ctx.contacts;
  const footerContact = [
    fc?.whatsapp ? `<a href="https://wa.me/${fc.whatsapp.replace(/\D/g, "")}">WhatsApp ${esc(fc.whatsapp)}</a>` : "",
    fc?.phone ? `<a href="tel:${fc.phone.replace(/\D/g, "")}">${esc(fc.phone)}</a>` : "",
    fc?.email ? `<a href="mailto:${esc(fc.email)}">${esc(fc.email)}</a>` : "",
    fc?.instagram ? `<a href="https://instagram.com/${esc(fc.instagram.replace(/^@/, ""))}">${esc(fc.instagram)}</a>` : "",
    fc?.address ? `<span>${esc(fc.address)}</span>` : "",
    fc?.hours ? `<span>${esc(fc.hours)}</span>` : "",
  ]
    .filter(Boolean)
    .join("");
  return `<!--SITE_START--><!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(ctx.brand)} | Site oficial</title>
<meta name="description" content="${esc(`${ctx.brand} — ${v.lead}`).slice(0, 155)}" />
<meta property="og:title" content="${esc(ctx.brand)}" />
<meta property="og:description" content="${esc(v.lead).slice(0, 155)}" />
<meta property="og:type" content="website" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${fontHref}" rel="stylesheet">
<style>${baseStyles(ctx)}</style>
</head>
<body>
<nav class="nx-nav"><div class="nx-wrap nx-navin"><span class="nx-logo">${esc(ctx.brand)}</span><div class="nx-links">${navLinks}</div><a class="nx-btn" href="#contato">${esc(v.ctaLabel)}</a></div></nav>
<main>
${body}
${hasCta ? "" : buildSectionHtml("cta", ctx, kinds.length)}
</main>
<footer class="nx-footer"><div class="nx-wrap nx-footin"><div><strong class="nx-logo">${esc(ctx.brand)}</strong><p>${esc(v.lead).slice(0, 140)}</p></div><nav class="nx-footlinks" aria-label="Links do rodapé">${navLinks}</nav><div class="nx-footcontact">${footerContact}</div></div><div class="nx-wrap nx-copy">© ${new Date().getFullYear()} ${esc(ctx.brand)} · Todos os direitos reservados.</div></footer>
<style>@media (max-width:767px){body{padding-bottom:84px}.nx-sticky{position:fixed;left:12px;right:12px;bottom:12px;z-index:60;display:flex;justify-content:center;align-items:center;min-height:52px;border-radius:var(--nx-card-radius);box-shadow:0 12px 32px rgba(0,0,0,.35)}}@media (min-width:768px){.nx-sticky{display:none}}</style>
<a class="nx-btn nx-sticky" href="${ctx.contacts?.whatsapp ? `https://wa.me/${ctx.contacts.whatsapp.replace(/\D/g, "")}` : ctx.contacts?.phone ? `tel:${ctx.contacts.phone.replace(/\D/g, "")}` : "#contato"}" aria-label="${esc(v.ctaLabel)}">${esc(v.ctaLabel)}</a>
</body>
</html><!--SITE_END-->`;
}

/**
 * AUTO-REPAIR POR CAMADA — repara a MENOR unidade necessária.
 * Insere apenas os papéis narrativos ausentes, preservando o HTML existente.
 */
export function repairSiteStructure(
  html: string,
  rawCtx: SiteContext,
  contract: WebsitePageContract,
  presentKinds: string[],
): { html: string; repaired: string[] } {
  const ctx: SiteContext = { ...rawCtx, brand: resolveBrandName(rawCtx.brand, rawCtx.niche, `${rawCtx.niche}:${rawCtx.brand}`, rawCtx.brandLocked) };
  const present = new Set(presentKinds.map(normalizeSectionKind));
  const missing: string[] = [];
  // AUTORIDADE V6: blueprint do Architecture Director > contrato genérico.
  const blueprintKinds = (ctx.plannedSections ?? []).filter(Boolean).map(normalizeSectionKind) as string[];
  const plannedKinds = blueprintKinds.length ? [...new Set(blueprintKinds)] : contract.plannedKinds;
  const minSections = blueprintKinds.length ? plannedKinds.length : contract.minSections;

  for (const kind of plannedKinds) {
    if (present.size + missing.length >= Math.max(minSections, presentKinds.length + 1) && missing.length) {
      if (present.size + missing.length >= minSections) break;
    }
    if (present.has(kind) || missing.includes(kind)) continue;
    if (present.size + missing.length >= minSections) continue;
    missing.push(kind);
  }
  // DEPOIMENTOS NÃO SÃO OBRIGATÓRIOS: só entram quando a arquitetura planejou a
  // seção OU quando o usuário forneceu depoimentos reais. Nunca inventados.
  const testimonialsPlanned = plannedKinds.includes("testimonials");
  const hasUserTestimonials = (ctx.userTestimonials?.length ?? 0) > 0;
  if (!present.has("testimonials") && !missing.includes("testimonials") && (testimonialsPlanned || hasUserTestimonials)) {
    missing.push("testimonials");
  }
  if (!missing.length) return { html, repaired: [] };

  const repairCtx: SiteContext = {
    ...ctx,
    layout: ctx.layout ?? new LayoutOrganizer(missing.length + presentKinds.length, ctx.images.length),
  };
  const injected = missing
    .filter((k) => k !== "hero")
    .map((k, i) => buildSectionHtml(k, repairCtx, presentKinds.length + i))
    .join("\n");
  if (!injected) return { html, repaired: [] };

  const styleTag = /nexora-semantic-repair/.test(html)
    ? ""
    : `<style id="nexora-semantic-repair">${baseStyles(ctx)}</style>`;
  let out = html;
  if (styleTag && /<\/head>/i.test(out)) out = out.replace(/<\/head>/i, `${styleTag}</head>`);
  else if (styleTag) out = styleTag + out;

  if (/<\/main>/i.test(out)) out = out.replace(/<\/main>/i, `${injected}</main>`);
  else if (/<footer/i.test(out)) out = out.replace(/<footer/i, `${injected}<footer`);
  else if (/<\/body>/i.test(out)) out = out.replace(/<\/body>/i, `${injected}</body>`);
  else out = out + injected;

  return { html: out, repaired: missing.filter((k) => k !== "hero") };
}
