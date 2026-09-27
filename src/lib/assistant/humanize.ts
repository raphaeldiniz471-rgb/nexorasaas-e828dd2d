/**
 * Camada única de apresentação: converte estados internos em textos humanos.
 * Nenhum código técnico deve chegar à interface — use sempre humanizeState().
 */
const LABELS: Record<string, string> = {
  NEW: "Começando",
  GOAL_IDENTIFIED: "Objetivo identificado",
  DIAGNOSIS_PENDING: "Preparando sua avaliação inicial",
  DIAGNOSIS_RUNNING: "Avaliação inicial em andamento",
  PROFILE_CREATED: "Perfil de estudo criado",
  CURRICULUM_READY: "Matérias organizadas",
  PLAN_READY: "Plano pronto",
  LESSON_READY: "Aula pronta",
  LESSON_IN_PROGRESS: "Aula em andamento",
  PRACTICE_PENDING: "Exercícios aguardando",
  ASSESSMENT_PENDING: "Avaliação aguardando",
  ASSESSMENT_IN_PROGRESS: "Avaliação em andamento",
  REVIEW_PENDING: "Revisão programada",
  REVIEW_SCHEDULED: "Revisão programada",
  SUBMITTED: "Respostas enviadas",
  LOCKED: "Respostas registradas",
  EVALUATING: "Corrigindo suas respostas",
  EVALUATED: "Corrigido",
  MASTERY_UPDATED: "Progresso atualizado",
  NEXT_ACTION_SELECTED: "Próximo passo definido",
  COMPLETED: "Concluído",
  IN_PROGRESS: "Em andamento",
  DOCUMENT_GENERATION: "Criando seu material",
  TOOL_EXECUTION: "Executando",
  pending: "Pendente",
  queued: "Na fila",
  running: "Em andamento",
  processing: "Processando",
  completed: "Concluído",
  done: "Concluído",
  ready: "Pronto",
  failed: "Não concluído",
  error: "Não concluído",
  cancelled: "Cancelado",
};

/** Etapas reais de execução exibidas durante processos longos. */
export const STEP_LABELS: Record<string, string> = {
  analyze: "Analisando seu pedido...",
  organize: "Organizando o conteúdo...",
  lesson: "Preparando sua aula...",
  exercises: "Criando os exercícios...",
  performance: "Analisando seu desempenho...",
  finalize: "Finalizando seu material...",
};

export function humanizeState(state: string | null | undefined): string {
  if (!state) return "";
  if (LABELS[state]) return LABELS[state];
  if (/^[A-Z0-9_]+$/.test(state) || /^[a-z]+(_[a-z]+)+$/.test(state)) {
    const t = state.toLowerCase().replace(/_/g, " ");
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  return state;
}

/** Remove vazamentos técnicos (códigos em CAIXA_ALTA, UUIDs, JSON bruto) de um texto. */
export function scrubTechnical(text: string): string {
  return text
    .replace(/\b[A-Z]{2,}(?:_[A-Z]{2,})+\b/g, (m) => humanizeState(m))
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "")
    .replace(/[ \t]{2,}/g, " ");
}
