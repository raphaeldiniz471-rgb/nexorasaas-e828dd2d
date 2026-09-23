export const ASSISTANT_LEVELS = ["simple", "medium", "plus"] as const;

export type AssistantLevel = (typeof ASSISTANT_LEVELS)[number];

export const ASSISTANT_LEVEL_RANK: Record<AssistantLevel, number> = {
  simple: 0,
  medium: 1,
  plus: 2,
};

export const ASSISTANT_LEVEL_INFO = {
  simple: {
    label: "Simples",
    description: "Assistente para tarefas, perguntas, criação e aprendizado.",
    tone: "success",
  },
  medium: {
    label: "Médio",
    description: "Mais capacidade para ensinar, criar, analisar e automatizar.",
    tone: "warning",
  },
  plus: {
    label: "Plus",
    description: "Execução avançada, automações complexas e orquestração de IAs.",
    tone: "premium",
  },
} as const;

export type AssistantCapability =
  // ---- Simples
  | "answer"
  | "teach"
  | "research"
  | "translate"
  | "summarize"
  | "calculate"
  | "exercise_basic"
  | "grade_exercise"
  | "write_text"
  | "improve_text"
  | "ideas"
  | "script"
  | "videos"
  | "create_content"
  | "create_pdf"
  | "manage_tasks"
  // ---- Médio
  | "study_plan"
  | "course"
  | "assessment"
  | "performance_analysis"
  | "workbook_pdf"
  | "simple_automation"
  // ---- Plus
  | "complex_automation"
  | "workflow"
  | "autonomous_agent"
  | "external_orchestration";

export const CAPABILITY_LEVEL: Record<AssistantCapability, AssistantLevel> = {
  answer: "simple",
  teach: "simple",
  research: "simple",
  translate: "simple",
  summarize: "simple",
  calculate: "simple",
  exercise_basic: "simple",
  grade_exercise: "simple",
  write_text: "simple",
  improve_text: "simple",
  ideas: "simple",
  script: "simple",
  videos: "simple",
  create_content: "simple",
  create_pdf: "simple",
  manage_tasks: "simple",

  study_plan: "medium",
  course: "medium",
  assessment: "medium",
  performance_analysis: "medium",
  workbook_pdf: "medium",
  simple_automation: "medium",

  complex_automation: "plus",
  workflow: "plus",
  autonomous_agent: "plus",
  external_orchestration: "plus",
};

export const CAPABILITY_LABEL: Record<AssistantCapability, string> = {
  answer: "responder perguntas",
  teach: "ensinar",
  research: "pesquisar",
  translate: "traduzir",
  summarize: "resumir",
  calculate: "calcular",
  exercise_basic: "criar exercícios",
  grade_exercise: "corrigir exercícios",
  write_text: "escrever textos",
  improve_text: "revisar textos",
  ideas: "gerar ideias",
  script: "criar roteiros",
  videos: "encontrar vídeos",
  create_content: "criar conteúdo",
  create_pdf: "criar PDF",
  manage_tasks: "organizar tarefas",
  study_plan: "criar planos de estudo",
  course: "criar cursos e aulas",
  assessment: "criar avaliações e gabaritos",
  performance_analysis: "analisar desempenho",
  workbook_pdf: "criar apostilas e e-books",
  simple_automation: "criar automações simples",
  complex_automation: "criar automações complexas",
  workflow: "criar workflows de várias etapas",
  autonomous_agent: "executar objetivos de forma autônoma",
  external_orchestration: "orquestrar IAs externas",
};

export function levelAllows(level: AssistantLevel, capability: AssistantCapability): boolean {
  return ASSISTANT_LEVEL_RANK[level] >= ASSISTANT_LEVEL_RANK[CAPABILITY_LEVEL[capability]];
}

/** Nível mínimo exigido por uma capacidade. */
export function requiredLevel(capability: AssistantCapability): AssistantLevel {
  return CAPABILITY_LEVEL[capability];
}

export function capabilitiesFor(level: AssistantLevel): AssistantCapability[] {
  return (Object.keys(CAPABILITY_LEVEL) as AssistantCapability[]).filter((c) => levelAllows(level, c));
}

/** Mensagem única de bloqueio, usada no backend e na interface. */
export function capabilityDeniedMessage(capability: AssistantCapability): string {
  const needed = ASSISTANT_LEVEL_INFO[CAPABILITY_LEVEL[capability]].label;
  return `Para ${CAPABILITY_LABEL[capability]} é necessário o nível ${needed}.`;
}

/** Gate de backend: lança Response 403 quando o nível não permite. */
export function assertCapability(level: AssistantLevel, capability: AssistantCapability): void {
  if (!levelAllows(level, capability)) {
    throw new Response(capabilityDeniedMessage(capability), { status: 403 });
  }
}

export function maxLevelForPlan(plan: string, owner = false): AssistantLevel {
  if (owner || plan === "pro_plus") return "plus";
  if (plan === "pro") return "medium";
  return "simple";
}

export function clampAssistantLevel(selected: AssistantLevel, maximum: AssistantLevel): AssistantLevel {
  return ASSISTANT_LEVEL_RANK[selected] <= ASSISTANT_LEVEL_RANK[maximum] ? selected : maximum;
}

export function isAssistantLevel(value: unknown): value is AssistantLevel {
  return typeof value === "string" && ASSISTANT_LEVELS.includes(value as AssistantLevel);
}
