/**
 * ETAPA 2 — BUSINESS STRATEGIST.
 * Responde: "qual ação queremos?" e "por que o visitante tomaria essa ação?".
 * A arquitetura só nasce depois desta etapa.
 */
import type { Briefing, Strategy } from "./types";

const CTA_BY_ACTION: Record<string, { primary: string; secondary: string; goal: string }> = {
  agendar: { primary: "Agendar horário", secondary: "Ver serviços", goal: "gerar agendamentos" },
  comprar: { primary: "Comprar agora", secondary: "Ver catálogo", goal: "gerar vendas diretas" },
  orcamento: { primary: "Pedir orçamento", secondary: "Ver trabalhos", goal: "gerar solicitações de orçamento" },
  contato: { primary: "Falar no WhatsApp", secondary: "Conhecer o trabalho", goal: "gerar contatos qualificados" },
  cadastro: { primary: "Começar agora", secondary: "Ver como funciona", goal: "gerar cadastros" },
};

const OBJECTIONS_BASE: Record<string, string[]> = {
  agendar: ["Vou conseguir horário quando preciso?", "O atendimento é realmente bom?", "Onde fica e como chego?"],
  comprar: ["Vale o preço?", "É seguro comprar aqui?", "E se não servir para mim?"],
  orcamento: ["Quanto custa aproximadamente?", "Vocês têm experiência no meu caso?", "Em quanto tempo fica pronto?"],
  contato: ["Vão me responder rápido?", "Atendem o meu caso?", "Posso confiar nesse trabalho?"],
  cadastro: ["Preciso pagar agora?", "É complicado de usar?", "Meus dados ficam seguros?"],
};

export function buildStrategy(b: Briefing): Strategy {
  const cta = CTA_BY_ACTION[b.desiredAction] ?? CTA_BY_ACTION["contato"]!;
  const audience = b.audience ?? (b.positioning === "premium" || b.positioning === "luxury"
    ? "público que valoriza cuidado, exclusividade e atendimento de alto padrão"
    : "pessoas da região que buscam um serviço confiável e resolvido sem complicação");

  const valueProposition =
    b.differentials[0] ??
    (b.offer ? `${b.offer} com padrão consistente e atendimento direto` : `${b.niche} com execução consistente e atendimento direto`);

  const trustLevel: Strategy["trustLevel"] =
    b.desiredAction === "comprar" || b.positioning === "premium" || b.positioning === "luxury" ? "high" : b.desiredAction === "agendar" ? "medium" : "medium";

  // Benefícios nascem de FATOS reais. Sem diferencial e sem serviço informado,
  // a seção fica vazia — é melhor que uma frase de catálogo.
  const benefits = (
    b.differentials.length
      ? b.differentials
      : b.serviceFacts.length
        ? b.serviceFacts.slice(0, 4).map((sv) => (sv.price ? `${sv.name} com valor fechado (${sv.price})` : `${sv.name} com escopo combinado antes de começar`))
        : b.services.slice(0, 4).map((sv) => `${sv} com escopo combinado antes de começar`)
  ).slice(0, 6);


  const proofsNeeded = [
    b.factsMissing.includes("testimonials") ? "prova visual do trabalho (galeria/portfólio)" : "depoimentos reais informados",
    "detalhamento honesto da oferta",
    b.factsMissing.includes("team") ? "transparência sobre o processo" : "apresentação da equipe",
  ];

  const journey = ["attention", "interest", "value", "trust", "proof", "objection", "action"];

  const informationPriority = [
    b.offer ? `oferta principal: ${b.offer}` : "oferta principal",
    "diferenciais reais",
    "prova/credibilidade",
    "como agir (CTA)",
    "contato e localização",
  ];

  return {
    version: "NGE_STRATEGY_V1",
    primaryGoal: b.goal ?? cta.goal,
    secondaryGoal: "construir confiança suficiente para o visitante agir no primeiro acesso",
    audience,
    valueProposition,
    mainArgument: b.differentials[0] ?? valueProposition,
    benefits,
    objections: OBJECTIONS_BASE[b.desiredAction] ?? OBJECTIONS_BASE["contato"]!,
    proofsNeeded,
    trustLevel,
    ctaPrimary: cta.primary,
    ctaSecondary: cta.secondary,
    journey,
    informationPriority,
    whyTheyAct: `${valueProposition.charAt(0).toUpperCase()}${valueProposition.slice(1)}. Você combina tudo antes e sabe exatamente o que esperar.`,
  };
}
