/**
 * NEXORA — ROLE HOME ENGINE.
 *
 * A Home de cada perfil representa a MISSÃO OPERACIONAL do papel, nunca a
 * simples lista de módulos acessíveis. Deriva de:
 *
 *   Perfil → Autoridade → Responsabilidades → Jornada → Objetivo principal
 *          → Ação mais frequente → Prioridade operacional → Contexto do negócio
 *
 * Regras absolutas:
 *   - Nenhum perfil pode reutilizar integralmente a Home de outro.
 *   - Rota inicial, objetivo, CTA principal, painel e blocos são exclusivos.
 *   - Falha imediata (ROLE_EXPERIENCE_SHARED_HOME) antes da auditoria final.
 */
import type { RoleAuthorityLevel } from "./role-module-authority.server";
import type { ExperienceVerb } from "./role-capability-matrix.server";

export type RoleHomeBlock = { id: string; title: string; items: string[] };

export type RoleHomeBlueprint = {
  /** Rota inicial exclusiva do perfil. */
  route: string;
  slug: string;
  title: string;
  subtitle: string;
  /** Objetivo principal do perfil (missão operacional). */
  objective: string;
  intent: string;
  /** Ação mais frequente do perfil. */
  ctaPrimary: string;
  ctaSecondary: string;
  /** Painel principal (foco visual da Home). */
  panel: string;
  layout: string;
  priority: string;
  focus: string[];
};

export type RoleHome = RoleHomeBlueprint & {
  cards: Array<{ id: string; title: string; objective: string; priority: number }>;
  widgets: Array<{ kind: string; source: string; label?: string }>;
  kpis: Array<{ label: string; source: string }>;
  shortcuts: string[];
  notifications: string[];
  recentActivity: RoleHomeBlock;
  nextSteps: RoleHomeBlock;
  recommendations: RoleHomeBlock;
};

const norm = (s: string) =>
  (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const slugify = (s: string) =>
  norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "home";

type MissionSpec = {
  re: RegExp;
  slug: string;
  title: string;
  subtitle: string;
  objective: string;
  ctaPrimary: string;
  ctaSecondary: string;
  panel: string;
  focus: string[];
};

/**
 * Missões operacionais por papel. Cada entrada descreve o que o perfil
 * PRECISA resolver ao abrir o sistema — não os módulos que ele possui.
 */
const MISSIONS: MissionSpec[] = [
  {
    re: /(professor|instrutor|educador|pedagog|tutor)/,
    slug: "aulas-do-dia",
    title: "Aulas de Hoje",
    subtitle: "Turmas, atividades pendentes e desempenho da sala",
    objective: "Conduzir as aulas do dia e manter notas e frequência em dia.",
    ctaPrimary: "Iniciar aula de hoje",
    ctaSecondary: "Lançar notas e frequência",
    panel: "agenda-de-aulas",
    focus: ["aulas de hoje", "atividades pendentes", "notas", "frequência"],
  },
  {
    re: /(coach|personal|treinador)/,
    slug: "alunos-do-dia",
    title: "Alunos do Dia",
    subtitle: "Treinos, avaliações pendentes e progresso dos alunos",
    objective: "Atender os alunos do dia e evoluir os planos de treino.",
    ctaPrimary: "Abrir treino do próximo aluno",
    ctaSecondary: "Registrar avaliação física",
    panel: "agenda-de-atendimentos",
    focus: ["alunos do dia", "avaliações pendentes", "agenda", "progresso dos alunos"],
  },
  {
    re: /(medic|dentist|odonto|veterinari|terapeut|nutricion|psicolog|enfermeir)/,
    slug: "consultorio",
    title: "Consultório de Hoje",
    subtitle: "Agenda clínica, pacientes do dia e prontuários pendentes",
    objective: "Atender os pacientes agendados e concluir os registros clínicos.",
    ctaPrimary: "Chamar próximo paciente",
    ctaSecondary: "Concluir prontuário pendente",
    panel: "agenda-clinica",
    focus: ["agenda médica", "pacientes do dia", "prontuários pendentes", "prescrições"],
  },
  {
    re: /(corretor|imobiliari)/,
    slug: "carteira-de-imoveis",
    title: "Carteira de Imóveis",
    subtitle: "Imóveis ativos, leads quentes, visitas e propostas",
    objective: "Converter leads em visitas e propostas fechadas.",
    ctaPrimary: "Atender novo lead",
    ctaSecondary: "Agendar visita",
    panel: "pipeline-de-negociacoes",
    focus: ["imóveis ativos", "leads", "visitas", "propostas"],
  },
  {
    re: /(vendedor|comercial|sdr|closer|sales)/,
    slug: "pipeline-comercial",
    title: "Pipeline Comercial",
    subtitle: "Oportunidades do dia, follow-ups e propostas em aberto",
    objective: "Avançar as oportunidades e bater a meta do período.",
    ctaPrimary: "Trabalhar próxima oportunidade",
    ctaSecondary: "Enviar proposta",
    panel: "funil-de-vendas",
    focus: ["leads do dia", "follow-ups", "propostas", "meta"],
  },
  {
    re: /(recepcion|secretari|front|checkin|check-in|atendente|suporte|helpdesk)/,
    slug: "balcao",
    title: "Balcão de Atendimento",
    subtitle: "Check-ins, confirmações, fila e agenda do dia",
    objective: "Organizar a fila e garantir que ninguém fique sem atendimento.",
    ctaPrimary: "Fazer check-in",
    ctaSecondary: "Confirmar agendamentos",
    panel: "fila-de-atendimento",
    focus: ["check-ins", "confirmações", "fila", "agenda"],
  },
  {
    re: /(financ|contab|caixa|cobranc|tesour|billing)/,
    slug: "caixa",
    title: "Caixa e Recebíveis",
    subtitle: "Recebimentos, inadimplência e conciliação do período",
    objective: "Garantir o fluxo de caixa e a regularidade dos recebimentos.",
    ctaPrimary: "Conciliar recebimentos",
    ctaSecondary: "Cobrar inadimplentes",
    panel: "fluxo-de-caixa",
    focus: ["recebimentos", "inadimplência", "conciliação", "faturamento"],
  },
  {
    re: /(gerente|supervisor|coordenador|lider|manager|gestor)/,
    slug: "coordenacao-do-dia",
    title: "Coordenação do Dia",
    subtitle: "Equipe, metas, ocupação e pendências operacionais",
    objective: "Coordenar a equipe e destravar a execução do dia.",
    ctaPrimary: "Revisar pendências da equipe",
    ctaSecondary: "Redistribuir agenda",
    panel: "painel-da-equipe",
    focus: ["equipe", "metas do dia", "pendências", "ocupação"],
  },
  {
    re: /(administrador|admin|proprietari|owner|dono|diretor|ceo|socio|fundador)/,
    slug: "comando",
    title: "Centro de Comando",
    subtitle: "Resultado, risco, conformidade e decisões do negócio",
    objective: "Decidir com base em resultado, risco e conformidade.",
    ctaPrimary: "Revisar resultado do período",
    ctaSecondary: "Aprovar pendências críticas",
    panel: "visao-executiva",
    focus: ["resultado", "aprovações", "riscos", "crescimento"],
  },
  {
    re: /(aluno|estudante)/,
    slug: "meus-estudos",
    title: "Meus Estudos",
    subtitle: "Próximas aulas, tarefas, notas e desempenho",
    objective: "Acompanhar as aulas e entregar as tarefas em dia.",
    ctaPrimary: "Entrar na próxima aula",
    ctaSecondary: "Entregar tarefa pendente",
    panel: "linha-do-tempo-do-curso",
    focus: ["próximas aulas", "tarefas", "notas", "desempenho"],
  },
  {
    re: /(atleta|aluno de treino|praticante|membro)/,
    slug: "meu-treino",
    title: "Meu Treino de Hoje",
    subtitle: "Treino do dia, evolução física, frequência e metas",
    objective: "Executar o treino de hoje e evoluir nas metas pessoais.",
    ctaPrimary: "Começar treino de hoje",
    ctaSecondary: "Registrar evolução",
    panel: "treino-do-dia",
    focus: ["treino de hoje", "evolução física", "frequência", "próximos desafios"],
  },
  {
    re: /(paciente)/,
    slug: "minha-saude",
    title: "Minha Saúde",
    subtitle: "Próxima consulta, histórico, exames e evolução",
    objective: "Acompanhar meu tratamento e não perder consultas.",
    ctaPrimary: "Ver próxima consulta",
    ctaSecondary: "Enviar exame",
    panel: "linha-do-tempo-clinica",
    focus: ["próxima consulta", "histórico", "exames", "evolução"],
  },
  {
    re: /(cliente|consumidor|comprador|hospede|assinante|usuario final)/,
    slug: "minha-conta",
    title: "Minha Conta",
    subtitle: "Meus pedidos, agendamentos, propostas e favoritos",
    objective: "Acompanhar meus atendimentos e decidir o próximo passo.",
    ctaPrimary: "Ver meu próximo agendamento",
    ctaSecondary: "Solicitar atendimento",
    panel: "meus-atendimentos",
    focus: ["meus itens salvos", "agendamentos", "propostas", "histórico"],
  },
  {
    re: /(funcionari|colaborador|operador|tecnic|estoquista|garcom|barbeiro|cabeleireir|staff)/,
    slug: "minhas-tarefas",
    title: "Minhas Tarefas de Hoje",
    subtitle: "Fila de execução, prazos e registros do turno",
    objective: "Executar as tarefas do turno e registrar cada entrega.",
    ctaPrimary: "Iniciar próxima tarefa",
    ctaSecondary: "Registrar execução",
    panel: "fila-de-tarefas",
    focus: ["tarefas do turno", "prazos", "registros", "pendências"],
  },
];

const AUTHORITY_FALLBACK: Record<RoleAuthorityLevel, Omit<MissionSpec, "re">> = {
  governance: {
    slug: "comando", title: "Centro de Comando",
    subtitle: "Resultado, risco e conformidade do negócio",
    objective: "Decidir com base em resultado, risco e conformidade.",
    ctaPrimary: "Revisar resultado do período", ctaSecondary: "Aprovar pendências críticas",
    panel: "visao-executiva", focus: ["resultado", "aprovações", "riscos"],
  },
  management: {
    slug: "coordenacao-do-dia", title: "Coordenação do Dia",
    subtitle: "Equipe, metas e execução do dia",
    objective: "Coordenar a equipe e destravar a execução do dia.",
    ctaPrimary: "Revisar pendências da equipe", ctaSecondary: "Redistribuir agenda",
    panel: "painel-da-equipe", focus: ["equipe", "metas", "pendências"],
  },
  specialist: {
    slug: "execucao-tecnica", title: "Execução Técnica",
    subtitle: "Atendimentos do dia e registros pendentes",
    objective: "Executar o trabalho técnico e registrar cada entrega.",
    ctaPrimary: "Abrir próximo atendimento", ctaSecondary: "Concluir registro pendente",
    panel: "agenda-de-atendimentos", focus: ["atendimentos", "registros", "agenda"],
  },
  operations: {
    slug: "rotina-operacional", title: "Rotina Operacional",
    subtitle: "Fila do dia, prazos e encaminhamentos",
    objective: "Organizar a fila do dia e encaminhar cada demanda.",
    ctaPrimary: "Atender próximo item da fila", ctaSecondary: "Registrar encaminhamento",
    panel: "fila-de-atendimento", focus: ["fila", "prazos", "encaminhamentos"],
  },
  self_service: {
    slug: "minha-area", title: "Minha Área",
    subtitle: "Meus dados, histórico e próximos passos",
    objective: "Acompanhar minha jornada e resolver o próximo passo sozinho.",
    ctaPrimary: "Ver meu próximo passo", ctaSecondary: "Atualizar meus dados",
    panel: "minha-jornada", focus: ["próximos passos", "histórico", "meus dados"],
  },
};

const PRIORITY_BY_AUTHORITY: Record<RoleAuthorityLevel, string> = {
  governance: "decisao",
  management: "coordenacao",
  specialist: "execucao",
  operations: "fluxo",
  self_service: "autonomia",
};

const LAYOUT_BY_AUTHORITY: Record<RoleAuthorityLevel, string> = {
  governance: "executive-brief",
  management: "team-board",
  specialist: "agenda-first",
  operations: "queue-first",
  self_service: "journey-first",
};

export function resolveRoleMission(role: string, authority: RoleAuthorityLevel): Omit<MissionSpec, "re"> {
  const n = norm(role);
  const hit = MISSIONS.find((m) => m.re.test(n));
  if (hit) {
    const { re: _re, ...rest } = hit;
    return rest;
  }
  const base = AUTHORITY_FALLBACK[authority];
  // Perfil personalizado: a missão nasce dos próprios termos do papel.
  return {
    ...base,
    slug: `${slugify(role)}-${base.slug}`,
    title: `${base.title} — ${role}`,
    subtitle: `${base.subtitle} sob responsabilidade de ${role}`,
    objective: `${base.objective} Escopo declarado: ${role}.`,
    ctaPrimary: `${base.ctaPrimary} (${role})`,
    panel: `${slugify(role)}-${base.panel}`,
    focus: [...base.focus, `responsabilidades de ${role}`],
  };
}

/** Blueprint estático da Home (missão), antes da composição dinâmica. */
export function buildRoleHomeBlueprint(args: {
  role: string;
  roleSlug: string;
  authority: RoleAuthorityLevel;
  businessName: string;
  niche: string;
}): RoleHomeBlueprint {
  const mission = resolveRoleMission(args.role, args.authority);
  return {
    route: `/${args.roleSlug}/${mission.slug}`,
    slug: mission.slug,
    title: mission.title,
    subtitle: mission.subtitle,
    objective: mission.objective,
    intent: `${mission.objective} Contexto: ${args.businessName}${args.niche ? ` (${args.niche})` : ""}.`,
    ctaPrimary: mission.ctaPrimary,
    ctaSecondary: mission.ctaSecondary,
    panel: mission.panel,
    layout: LAYOUT_BY_AUTHORITY[args.authority],
    priority: PRIORITY_BY_AUTHORITY[args.authority],
    focus: mission.focus,
  };
}

/** Blocos narrativos derivados da missão + verbos reais do perfil. */
export function buildRoleHomeBlocks(args: {
  role: string;
  blueprint: RoleHomeBlueprint;
  verbs: ExperienceVerb[];
  modules: string[];
}): Pick<RoleHome, "recentActivity" | "nextSteps" | "recommendations"> {
  const { role, blueprint, verbs, modules } = args;
  const v = new Set(verbs);
  return {
    recentActivity: {
      id: `${blueprint.slug}-atividade`,
      title: "Atividade recente",
      items: blueprint.focus.slice(0, 3).map((f) => `Últimos registros de ${f} (${role})`),
    },
    nextSteps: {
      id: `${blueprint.slug}-proximos-passos`,
      title: "Próximos passos",
      items: [
        blueprint.ctaPrimary,
        blueprint.ctaSecondary,
        ...(v.has("approve") ? ["Aprovar itens aguardando decisão"] : []),
        ...(v.has("finance") ? ["Revisar valores em aberto"] : []),
      ].slice(0, 4),
    },
    recommendations: {
      id: `${blueprint.slug}-recomendacoes`,
      title: "Recomendações",
      items: [
        `Priorize ${blueprint.focus[0] ?? "as pendências do dia"} para cumprir: ${blueprint.objective}`,
        ...modules.slice(0, 2).map((m) => `Mantenha ${m} atualizado para sustentar a rotina de ${role}`),
      ],
    },
  };
}

export class RoleHomeIsolationError extends Error {
  code = "ROLE_EXPERIENCE_SHARED_HOME" as const;
  constructor(public details: string[]) {
    super(`ROLE_EXPERIENCE_SHARED_HOME: ${details.join(" | ")}`);
    this.name = "RoleHomeIsolationError";
  }
}

type HomeLike = { role: string; slug: string; home: RoleHome };

/**
 * Auditoria interna (antes da auditoria de isolamento final): nenhuma Home
 * pode ser reutilizada integralmente por outro perfil.
 */
export function auditRoleHomeIsolation(items: HomeLike[]): string[] {
  const problems: string[] = [];
  const dims: Array<[keyof RoleHome, string]> = [
    ["slug", "rota inicial"],
    ["objective", "objetivo"],
    ["ctaPrimary", "CTA principal"],
    ["panel", "painel principal"],
  ];
  for (const it of items) {
    const h = it.home;
    if (!h?.route || !h.slug || !h.title || !h.objective || !h.ctaPrimary || !h.ctaSecondary || !h.panel) {
      problems.push(`perfil "${it.role}" sem Home própria completa`);
      continue;
    }
    if (!h.recentActivity?.items.length || !h.nextSteps?.items.length || !h.recommendations?.items.length) {
      problems.push(`perfil "${it.role}" sem blocos próprios na Home`);
    }
  }
  for (const [dim, label] of dims) {
    const map = new Map<string, string[]>();
    for (const it of items) {
      const key = String((it.home as Record<string, unknown>)[dim] ?? "");
      const arr = map.get(key) ?? [];
      arr.push(it.role);
      map.set(key, arr);
    }
    for (const [, roles] of map) {
      if (roles.length > 1) problems.push(`perfis ${roles.join(", ")} compartilham ${label} da Home`);
    }
  }
  return problems;
}

/** Garante slugs de Home exclusivos mesmo com missões próximas. */
export function ensureUniqueHomeSlugs<T extends { role: string; roleSlug: string; blueprint: RoleHomeBlueprint }>(
  entries: T[],
): T[] {
  const seen = new Map<string, number>();
  for (const e of entries) {
    const count = seen.get(e.blueprint.slug) ?? 0;
    seen.set(e.blueprint.slug, count + 1);
    if (count > 0) {
      const discriminator = slugify(e.role);
      e.blueprint.slug = `${e.blueprint.slug}-${discriminator}`;
      e.blueprint.route = `/${e.roleSlug}/${e.blueprint.slug}`;
      e.blueprint.title = `${e.blueprint.title} — ${e.role}`;
      e.blueprint.objective = `${e.blueprint.objective} Responsabilidade específica de ${e.role}.`;
      e.blueprint.ctaPrimary = `${e.blueprint.ctaPrimary} (${e.role})`;
      e.blueprint.panel = `${discriminator}-${e.blueprint.panel}`;
    }
  }
  return entries;
}
