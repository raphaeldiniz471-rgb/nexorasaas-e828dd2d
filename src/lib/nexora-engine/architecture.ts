/**
 * ETAPA 4 — ARCHITECTURE DIRECTOR.
 * A arquitetura nasce da ESTRATÉGIA + COPY, nunca de uma sequência fixa.
 * Cada seção carrega id, type, purpose, reason, content_requirements,
 * conversion_role e visual_role.
 */
import type {
  ArchitecturePlan,
  Briefing,
  ConversionRole,
  CopyBrief,
  PagePlan,
  SectionPlan,
  Strategy,
} from "./types";
import { fnv1a } from "./seed";
import { buildFaq } from "./faq";
import { extractRequirements } from "./requirements";
import { extractRequestedOrder, semanticSections } from "./requirement-graph";
import { parsePromptSections } from "./facts-rich";

type Candidate = {
  type: string;
  role: ConversionRole;
  visual: string;
  purpose: string;
  reason: string;
  base: number;
  needs?: string[];
  gate?: (b: Briefing, s: Strategy) => boolean;
};

const CANDIDATES: Candidate[] = [
  {
    type: "hero",
    role: "attention",
    visual: "abertura",
    purpose: "capturar atenção e dizer o que é em 3 segundos",
    reason: "sem clareza inicial o visitante sai antes de entender a oferta",
    base: 100,
  },
  {
    type: "highlights",
    role: "interest",
    visual: "faixa de reforço",
    purpose: "reforçar três motivos imediatos para continuar lendo",
    base: 62,
    reason: "o visitante precisa de um motivo rápido para descer a página",
  },
  {
    type: "services",
    role: "value",
    visual: "área principal",
    purpose: "apresentar a oferta principal com clareza",
    reason: "é a informação que o visitante veio buscar",
    base: 95,
    needs: ["serviços ou produtos"],
    gate: (b) => b.services.length > 0 || b.products.length > 0,
  },
  {
    type: "benefits",
    role: "value",
    visual: "argumentação",
    purpose: "traduzir a oferta em benefício percebido",
    reason: "a oferta sozinha não explica por que vale a pena",
    base: 78,
  },
  {
    type: "gallery",
    role: "proof",
    visual: "prova visual",
    purpose: "mostrar o trabalho real em vez de prometer",
    reason: "prova visual reduz a desconfiança antes do CTA",
    base: 74,
  },
  {
    type: "about",
    role: "trust",
    visual: "narrativa",
    purpose: "dar rosto e contexto ao negócio",
    reason: "pessoas compram de quem elas conseguem identificar",
    base: 66,
  },
  {
    type: "process",
    role: "objection",
    visual: "passo a passo",
    purpose: "eliminar a dúvida sobre como funciona",
    reason: "processo desconhecido trava a decisão",
    base: 64,
  },
  {
    type: "testimonials",
    role: "proof",
    visual: "prova social",
    purpose: "mostrar experiência de outros clientes",
    reason: "prova social sustenta a promessa",
    base: 70,
    gate: (b) => b.testimonials.length > 0,
  },
  {
    type: "team",
    role: "trust",
    visual: "pessoas",
    purpose: "apresentar quem executa",
    reason: "quando o serviço é pessoal, a equipe é o argumento",
    base: 48,
    gate: (b) => b.team.length > 0,
  },
  {
    type: "pricing",
    role: "objection",
    visual: "tabela de valor",
    purpose: "responder a pergunta de preço",
    reason: "preço oculto é a maior objeção silenciosa",
    base: 52,
    gate: (b) => b.serviceFacts.some((x) => !!x.price),
  },
  {
    type: "faq",
    role: "objection",
    visual: "perguntas",
    purpose: "derrubar as objeções restantes",
    reason: "quem chega até aqui tem dúvidas específicas",
    base: 58,
    gate: (b, s) => buildFaq(b, s).length >= 2,
  },
  {
    type: "location",
    role: "utility",
    visual: "mapa/endereço",
    purpose: "mostrar onde encontrar",
    reason: "negócio local precisa ser encontrável",
    base: 50,
    gate: (b) => b.addressLines.length > 0 || b.hoursLines.length > 0,
  },
  {
    type: "menu",
    role: "value",
    visual: "cardápio",
    purpose: "listar os itens do cardápio com preço real",
    reason: "quem procura cardápio quer ver os itens e valores",
    base: 88,
    needs: ["itens de cardápio"],
    gate: (b) => (b.menuCategories?.length ?? 0) > 0,
  },
  {
    type: "products",
    role: "value",
    visual: "catálogo",
    purpose: "apresentar os produtos informados",
    reason: "o visitante precisa ver o que está à venda",
    base: 70,
    needs: ["produtos"],
    gate: (b) => b.products.length > 0 && b.services.length === 0,
  },
  {
    type: "booking",
    role: "action",
    visual: "agendamento",
    purpose: "permitir agendar pelo canal real do negócio",
    reason: "quem quer marcar hora não pode depender de procurar o contato",
    base: 82,
    needs: ["canal de agendamento"],
    gate: (b) =>
      /\bagendar|agendamento|marcar (?:hora|hor[áa]rio|consulta)|reserva/i.test(b.rawPrompt) &&
      !!(b.contacts.whatsapp || b.contacts.phone || b.contacts.email || b.links.length),
  },
  {
    type: "contact",
    role: "action",
    visual: "canal direto",
    purpose: "abrir o canal de contato",
    reason: "sem canal claro a intenção se perde",
    base: 80,
  },
  {
    type: "contact_form",
    role: "action",
    visual: "formulário",
    purpose: "receber mensagens de quem prefere escrever",
    reason: "parte dos visitantes não liga nem manda WhatsApp na hora",
    base: 76,
    gate: () => false,
  },
  {
    type: "cta",
    role: "action",
    visual: "fechamento",
    purpose: "conduzir à ação principal",
    reason: "a página precisa fechar com um pedido claro",
    base: 90,
  },
  {
    type: "footer",
    role: "utility",
    visual: "rodapé",
    purpose: "encerrar com informações institucionais",
    reason: "fechamento visual e navegação de apoio",
    base: 100,
  },
];

const ROLE_ORDER: ConversionRole[] = [
  "attention",
  "interest",
  "value",
  "trust",
  "proof",
  "objection",
  "action",
  "utility",
];

/**
 * Seções que podem ser criadas com conteúdo REAL sem inventar nada.
 * Quando o usuário pede uma delas, nenhum gate genérico pode removê-la.
 */
const EXPLICIT_BYPASS = new Set([
  "gallery",
  "about",
  "benefits",
  "contact",
  "contact_form",
  "process",
  "services",
  "faq",
  "highlights",
  "pricing",
  "location",
  "team",
  "testimonials",
  "booking",
]);

/** Pedido de FORMULÁRIO é diferente de pedido de "contato": exige campos reais. */
const FORM_RX =
  /\bformul[áa]rio|form de contato|deixar (?:o )?(?:e-?mail|recado|mensagem)|enviar mensagem|captar leads?|newsletter\b/i;
/** Pedido de PÁGINAS SEPARADAS (estrutura multipágina de verdade). */
const MULTIPAGE_RX =
  /\bmultip[áa]gina|multi ?p[áa]gina|p[áa]ginas separadas|menu com p[áa]ginas|site completo com p[áa]ginas|v[áa]rias p[áa]ginas|p[áa]gina de [a-zà-ÿ]+ separada\b/i;

/** Distribuição das seções por página quando o cliente pede páginas separadas. */
const PAGE_BLUEPRINT: Array<{ slug: string; name: string; purpose: string; types: string[] }> = [
  {
    slug: "home",
    name: "Início",
    purpose: "apresentar o negócio e levar à ação principal",
    types: ["hero", "highlights", "benefits", "cta"],
  },
  {
    slug: "servicos",
    name: "Serviços",
    purpose: "detalhar a oferta e os preços",
    types: ["services", "menu", "products", "pricing", "process"],
  },
  {
    slug: "sobre",
    name: "Sobre",
    purpose: "dar contexto, história e equipe",
    types: ["about", "team", "testimonials"],
  },
  { slug: "galeria", name: "Galeria", purpose: "mostrar o trabalho real", types: ["gallery"] },
  {
    slug: "contato",
    name: "Contato",
    purpose: "abrir canal, endereço e agendamento",
    types: ["contact", "contact_form", "booking", "location", "faq"],
  },
];

export function buildArchitecture(
  b: Briefing,
  s: Strategy,
  c: CopyBrief,
  seed: string,
): ArchitecturePlan {
  const req = extractRequirements(b.rawPrompt);
  const forbidden = new Set(req.forbiddenSections);
  // Reconhecimento semântico: intenção vale mesmo sem a palavra exata da seção.
  // "SERVIÇOS" só vira bloco de menu quando existem itens de menu de fato;
  // sem isso é a seção de serviços comum (barbearia, clínica, estúdio).
  const menuIsReal = (b.menuCategories?.length ?? 0) > 0;
  const richSections = parsePromptSections(b.rawPrompt).map(
    (section) =>
      ({ chef: "team", reservations: "booking", menu: menuIsReal ? "menu" : "services" })[
        section.key
      ] ?? section.key,
  );
  // Formulário é funcionalidade, não sinônimo de "contato": só entra se pedido.
  const formRequested = FORM_RX.test(b.rawPrompt) ? ["contact_form"] : [];
  const explicit = Array.from(
    new Set([
      ...req.requestedSections,
      ...semanticSections(b.rawPrompt),
      ...richSections,
      ...formRequested,
    ]),
  ).filter((k) => !forbidden.has(k));

  const scored = CANDIDATES.filter((cand) => {
    if (forbidden.has(cand.type)) return false;
    if (!cand.gate) return true;
    // Pedido explícito vence o gate — desde que a seção não dependa de inventar fato.
    if (explicit.includes(cand.type) && EXPLICIT_BYPASS.has(cand.type)) return true;
    return cand.gate(b, s);
  }).map((cand) => {
    let score = cand.base;
    if (explicit.includes(cand.type)) score += 60;
    if (cand.role === "proof" && s.trustLevel === "high") score += 14;
    if (cand.role === "objection" && s.trustLevel === "high") score += 10;
    if (cand.type === "gallery" && b.factsMissing.includes("testimonials")) score += 8;
    if (cand.type === "services" && b.services.length) score += 12;
    // variação determinística entre projetos (mesma entrada → mesma saída)
    score += (fnv1a(`${seed}|${cand.type}`) % 13) - 6;
    return { cand, score };
  });

  const densityCap = b.specificity > 0.6 ? 13 : b.specificity > 0.35 ? 11 : 9;
  const available = new Set(scored.map((x) => x.cand.type));
  // Seções pedidas pelo usuário são obrigatórias: nunca caem pelo teto de densidade.
  const mandatory = new Set(
    ["hero", "services", "cta", "footer", "contact", ...explicit].filter(
      (t) => available.has(t) && !forbidden.has(t),
    ),
  );
  const chosen = scored
    .sort((a, z) => z.score - a.score)
    .filter((x, i) => mandatory.has(x.cand.type) || i < densityCap)
    .slice(0, densityCap + 2 + explicit.length);

  // ordenação pela jornada; dentro do mesmo papel, ordem determinística por relevância
  const byRole = new Map<ConversionRole, typeof chosen>();
  chosen.forEach((x) => {
    const arr = byRole.get(x.cand.role) ?? [];
    arr.push(x);
    byRole.set(x.cand.role, arr);
  });

  const sections: SectionPlan[] = [];
  ROLE_ORDER.forEach((role) => {
    const group = byRole.get(role) ?? [];
    // Nunca embaralhado: quem tem mais relevância para ESTE negócio vem antes.
    const ordered = [...group].sort(
      (a, z) => z.score - a.score || a.cand.type.localeCompare(z.cand.type),
    );
    ordered.forEach(({ cand, score }) => {
      sections.push({
        id: `${cand.type}-${(fnv1a(`${seed}|${cand.type}|${sections.length}`) % 46656).toString(36)}`,
        type: cand.type,
        purpose: cand.purpose,
        reason: explicit.includes(cand.type)
          ? `${cand.reason} (pedido explícito do usuário)`
          : cand.reason,
        content_requirements: cand.needs ?? c.contentNeeds[cand.type] ?? [],
        conversion_role: cand.role,
        visual_role: cand.visual,
        priority: explicit.includes(cand.type) ? Math.max(score, 140) : score,
        density: score > 90 ? "high" : score > 60 ? "medium" : "low",
      });
    });
  });

  // ORDEM: pedido explícito do cliente vence a jornada interna (ROLE_ORDER).
  const requestedOrder = extractRequestedOrder(b.rawPrompt);
  let finalSections: SectionPlan[];
  if (requestedOrder?.length) {
    const rank = (s: SectionPlan) => {
      const i = requestedOrder.indexOf(s.type);
      return i >= 0 ? i : requestedOrder.length + sections.indexOf(s);
    };
    finalSections = [...sections].sort((a, z) => rank(a) - rank(z));
  } else {
    // hero primeiro; footer último (apenas quando o cliente não pediu ordem)
    const hero = sections.find((x) => x.type === "hero");
    const footer = sections.find((x) => x.type === "footer");
    const middle = sections.filter((x) => x !== hero && x !== footer);
    finalSections = [...(hero ? [hero] : []), ...middle, ...(footer ? [footer] : [])];
  }
  // Galeria removida do motor por decisão do usuário: nunca gerar seção de galeria.
  finalSections = finalSections.filter((x) => x.type !== "gallery");


  const wantsMulti = MULTIPAGE_RX.test(b.rawPrompt);

  // MULTIPÁGINA REAL: cada página recebe suas seções, título e propósito.
  // Só é multipágina quando sobram páginas com conteúdo de verdade.
  let pages: PagePlan[] = [];
  if (wantsMulti) {
    const used = new Set<string>();
    const footer = finalSections.find((x) => x.type === "footer");
    const planned = PAGE_BLUEPRINT.map((blueprint) => {
      const owned = finalSections.filter(
        (x) => blueprint.types.includes(x.type) && !used.has(x.id),
      );
      owned.forEach((x) => used.add(x.id));
      return { blueprint, owned };
    }).filter((p) => p.owned.length > 0);
    const leftovers = finalSections.filter((x) => !used.has(x.id) && x.type !== "footer");
    if (planned.length >= 2) {
      const firstPage = planned[0]!;
      firstPage.owned = [...firstPage.owned, ...leftovers];
      leftovers.forEach((x) => used.add(x.id));
      pages = planned.map(({ blueprint, owned }) => ({
        slug: blueprint.slug,
        name: blueprint.slug === "home" ? (b.businessName ?? blueprint.name) : blueprint.name,
        purpose: blueprint.slug === "home" ? s.primaryGoal : blueprint.purpose,
        sections: [...owned, ...(footer ? [footer] : [])],
      }));
    }
  }

  if (!pages.length) {
    pages = [
      {
        slug: "home",
        name: b.businessName ?? "Início",
        purpose: s.primaryGoal,
        sections: finalSections,
      },
    ];
  }

  const isMulti = pages.length > 1;
  return {
    version: "NGE_ARCHITECTURE_V1",
    experienceType: isMulti ? "SITE_MULTIPAGE" : "LANDING_PAGE",
    reason: isMulti
      ? "o usuário pediu páginas separadas e existe conteúdo real para cada página"
      : wantsMulti
        ? "páginas separadas foram pedidas, mas o conteúdo informado só sustenta uma página"
        : "a decisão do visitante cabe em uma jornada única e contínua",
    pages,
    navigation: isMulti
      ? pages.map((p) => p.slug)
      : finalSections
          .filter((x) =>
            [
              "services",
              "menu",
              "gallery",
              "about",
              "testimonials",
              "faq",
              "contact",
              "contact_form",
              "booking",
            ].includes(x.type),
          )
          .map((x) => x.type),
  };
}
