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
  | "answer"
  | "teach"
  | "research"
  | "create_content"
  | "create_pdf"
  | "manage_tasks"
  | "study_plan"
  | "simple_automation"
  | "complex_automation"
  | "external_orchestration";

const CAPABILITY_LEVEL: Record<AssistantCapability, AssistantLevel> = {
  answer: "simple",
  teach: "simple",
  research: "simple",
  create_content: "simple",
  create_pdf: "simple",
  manage_tasks: "simple",
  study_plan: "medium",
  simple_automation: "medium",
  complex_automation: "plus",
  external_orchestration: "plus",
};

export function levelAllows(level: AssistantLevel, capability: AssistantCapability): boolean {
  return ASSISTANT_LEVEL_RANK[level] >= ASSISTANT_LEVEL_RANK[CAPABILITY_LEVEL[capability]];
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