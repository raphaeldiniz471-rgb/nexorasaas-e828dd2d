/**
 * Central de Aprendizagem — regras puras (sem banco) usadas pela aba Aulas,
 * Dashboard e Assistente. Fonte única para: disciplinas por objetivo,
 * contexto pedagógico, estado das atividades, pontos fracos e próxima ação.
 */
import { detectSubject, type EducationSubject } from "./pedagogy";

export type PrepType = "enem" | "concurso" | "vestibular" | "escola" | "faculdade" | "certificacao" | "profissional" | "livre";
export type ActivityState = "not_started" | "in_progress" | "completed" | "review" | "needs_reinforcement" | "recommended" | "overdue" | "blocked";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function prepTypeFor(goal?: string | null, category?: string | null): PrepType {
  const g = norm(`${goal ?? ""} ${category ?? ""}`);
  if (/\benem\b/.test(g)) return "enem";
  if (/concurso|guarda|policia|tribunal|inss|banco do brasil|prefeitura|edital/.test(g)) return "concurso";
  if (/vestibular|fuvest|unicamp/.test(g)) return "vestibular";
  if (/faculdade|universidade|graduacao|academic/.test(g)) return "faculdade";
  if (/certifica/.test(g)) return "certificacao";
  if (/profissional|carreira|trabalho/.test(g)) return "profissional";
  if (/escola|serie|ano do ensino|fundamental|medio|prova escolar/.test(g)) return "escola";
  return "livre";
}

export const PREP_LABEL: Record<PrepType, string> = { enem: "ENEM", concurso: "Concurso público", vestibular: "Vestibular", escola: "Escola", faculdade: "Faculdade", certificacao: "Certificação", profissional: "Preparação profissional", livre: "Aprendizado livre" };

/** Disciplinas sugeridas por objetivo — nunca assume o mesmo conjunto para todos. */
export function disciplinesForGoal(goal?: string | null, category?: string | null): string[] {
  const g = norm(goal ?? "");
  const p = prepTypeFor(goal, category);
  if (p === "enem") return ["Matemática", "Linguagens", "Ciências Humanas", "Ciências da Natureza", "Redação"];
  if (p === "concurso") {
    if (/guarda/.test(g)) return ["Português", "Raciocínio Lógico", "Informática", "Direito Constitucional", "Direito Administrativo", "Legislação", "Conhecimentos específicos"];
    if (/policia|pm\b|pc\b|prf/.test(g)) return ["Português", "Raciocínio Lógico", "Direito Penal", "Direito Processual Penal", "Direito Constitucional", "Legislação especial"];
    if (/inss|previd/.test(g)) return ["Português", "Raciocínio Lógico", "Informática", "Direito Previdenciário", "Direito Constitucional", "Ética no serviço público"];
    if (/banco|caixa/.test(g)) return ["Português", "Matemática Financeira", "Conhecimentos Bancários", "Informática", "Atualidades do mercado financeiro"];
    return ["Português", "Raciocínio Lógico", "Informática", "Direito Constitucional", "Direito Administrativo", "Conhecimentos específicos"];
  }
  if (p === "vestibular") return ["Matemática", "Português", "Física", "Química", "Biologia", "História", "Geografia", "Redação"];
  return [];
}

export type ActivityContext = { objective: string; prepType: PrepType; area: string | null; discipline: string; subject: EducationSubject; topic: string; subtopic: string | null; level: string; activity: string };

export function buildActivityContext(i: { goal: string; category?: string | null; area?: string | null; discipline?: string | null; topic: string; subtopic?: string | null; level?: string | null; activity: string }): ActivityContext {
  const prepType = prepTypeFor(i.goal, i.category);
  const discipline = i.discipline || i.topic;
  return { objective: i.goal, prepType, area: i.area ?? null, discipline, subject: detectSubject(discipline, i.topic), topic: i.topic, subtopic: i.subtopic ?? null, level: i.level || PREP_LABEL[prepType], activity: i.activity };
}

/** Contexto mínimo exigido antes de gerar qualquer conteúdo. Retorna o que falta. */
export function missingContext(c: Partial<ActivityContext>): string[] {
  const m: string[] = [];
  if (!c.objective) m.push("objetivo"); if (!c.discipline) m.push("disciplina"); if (!c.topic) m.push("assunto"); if (!c.activity) m.push("tipo de atividade");
  return m;
}

/** Regra crítica: uma questão não pode pertencer claramente a outra disciplina. */
export function sameSubject(stem: string, expected: EducationSubject): boolean {
  if (expected === "geral") return true;
  const got = detectSubject(stem, stem);
  return got === "geral" || got === expected || (expected === "redacao" && got === "portugues") || (expected === "portugues" && got === "redacao");
}

/** Estrutura da aula conforme o contexto (objetivo + matéria). */
export function lessonSections(c: { prepType: PrepType; subject: EducationSubject; discipline?: string }): { key: string; label: string }[] {
  const d = norm(c.discipline ?? "");
  if (/direito|legisla|etica/.test(d)) return [["objetivo", "Objetivo"], ["conceito", "Conceito jurídico"], ["definicao", "Definição"], ["legislacao", "Legislação aplicável"], ["exemplo", "Exemplo"], ["ponto_prova", "Ponto de atenção"], ["fixacao", "Questões no padrão da prova"]].map(([key, label]) => ({ key, label }));
  if (c.subject === "portugues" || c.subject === "redacao") return [["objetivo", "Objetivo"], ["texto", "Texto"], ["analise", "Análise"], ["conceito", "Conceito"], ["interpretacao", "Interpretação"], ["aplicacao", "Aplicação"], ["fixacao", "Fixação"]].map(([key, label]) => ({ key, label }));
  if (["matematica", "fisica", "quimica"].includes(c.subject)) return [["objetivo", "Objetivo"], ["conceito", "Conceito"], ["formula", "Fórmula"], ["interpretacao", "Interpretação"], ["exemplo", "Exemplo"], ["aplicacao", "Aplicação"], ["fixacao", c.prepType === "enem" ? "Questão contextualizada" : "Fixação"]].map(([key, label]) => ({ key, label }));
  return [["objetivo", "Objetivo"], ["conceito", "Conceito"], ["entenda", "Entenda"], ["exemplo", "Exemplo"], ["ponto_prova", "Ponto de prova"], ["fixacao", "Fixação"]].map(([key, label]) => ({ key, label }));
}

/* ───────── Desempenho ───────── */
export type TopicStat = { nodeId: string; title: string; discipline: string; answered: number; correct: number; avgDifficulty: number; errorStreak: number; daysSinceReview: number | null };
export const MIN_ANSWERS = 4;

/** Pontuação 0..1 de necessidade de reforço; null quando não há dados suficientes. */
export function reinforcementScore(t: TopicStat): number | null {
  if (t.answered < MIN_ANSWERS) return null;
  const miss = 1 - t.correct / t.answered;
  const diffAdj = Math.max(0, (3 - (t.avgDifficulty || 2)) * 0.05); // errar fácil pesa mais
  const streak = Math.min(0.25, t.errorStreak * 0.08);
  const stale = t.daysSinceReview == null ? 0 : Math.min(0.15, t.daysSinceReview / 100);
  return Math.min(1, miss * 0.7 + diffAdj + streak + stale);
}

export function classifyTopics(stats: TopicStat[]) {
  const weak: (TopicStat & { score: number })[] = [], strong: (TopicStat & { rate: number })[] = [], insufficient: TopicStat[] = [];
  for (const t of stats) {
    const s = reinforcementScore(t);
    if (s == null) insufficient.push(t);
    else if (s >= 0.45) weak.push({ ...t, score: s });
    else if (t.correct / t.answered >= 0.75) strong.push({ ...t, rate: t.correct / t.answered });
  }
  weak.sort((a, b) => b.score - a.score); strong.sort((a, b) => b.rate - a.rate);
  return { weak, strong, insufficient };
}

/* ───────── Estados ───────── */
export function itemState(i: { state?: string | null; status?: string | null; day: string }, today: string, lessonOpen = false): ActivityState {
  if (i.state === "completed" || i.status === "done") return "completed";
  if (i.state && !["not_started", "overdue"].includes(i.state)) return i.state as ActivityState;
  if (lessonOpen) return "in_progress";
  if (i.day < today) return "overdue";
  return "not_started";
}

export const STATE_LABEL: Record<ActivityState, string> = { not_started: "Pendente", in_progress: "Em andamento", completed: "Concluída", review: "Em revisão", needs_reinforcement: "Precisa de reforço", recommended: "Recomendada", overdue: "Atrasada", blocked: "Bloqueada" };

/* ───────── Próxima ação ───────── */
export type Candidate = { kind: "lesson_resume" | "review" | "reinforce" | "plan_item" | "advance"; title: string; subtitle: string; journeyId: string; nodeId?: string | null; lessonId?: string; reviewId?: string; itemId?: string; itemKind?: string; minutes?: number; reason: string };

export function recommendNext(i: {
  openLessons: { id: string; journey_id: string; node_id: string; progress_pct: number; updated_at: string; title: string; discipline: string }[];
  dueReviews: { id: string; journey_id: string; node_id: string | null; title: string; due_date: string }[];
  weak: { nodeId: string; title: string; discipline: string; journeyId: string; score: number }[];
  items: { id: string; journey_id: string; node_id: string | null; title: string; kind: string; minutes: number; day: string; state: ActivityState; discipline?: string; priority?: number }[];
  today: string;
}): Candidate | null {
  // 1. Revisão vencida há mais de 2 dias tem prioridade (memória decai).
  const lateRev = i.dueReviews.find((r) => r.due_date <= addDays(i.today, -2));
  if (lateRev) return { kind: "review", title: lateRev.title, subtitle: "Revisão atrasada", journeyId: lateRev.journey_id, nodeId: lateRev.node_id, reviewId: lateRev.id, minutes: 10, reason: "Revisão vencida — evita esquecer o que já estudou." };
  // 2. Aula em andamento com progresso real.
  const open = [...i.openLessons].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  if (open && open.progress_pct > 0) return { kind: "lesson_resume", title: open.title, subtitle: open.discipline, journeyId: open.journey_id, nodeId: open.node_id, lessonId: open.id, minutes: Math.max(5, Math.round((100 - open.progress_pct) * 0.2)), reason: "Você parou no meio desta aula." };
  // 3. Assunto que precisa de reforço (com dados suficientes).
  const w = i.weak[0];
  if (w && w.score >= 0.6) return { kind: "reinforce", title: w.title, subtitle: w.discipline, journeyId: w.journeyId, nodeId: w.nodeId, minutes: 15, reason: "Seus resultados mostram que este assunto precisa de reforço." };
  // 4. Revisão de hoje.
  const rev = i.dueReviews[0];
  if (rev) return { kind: "review", title: rev.title, subtitle: "Revisão de hoje", journeyId: rev.journey_id, nodeId: rev.node_id, reviewId: rev.id, minutes: 10, reason: "Revisão programada para hoje." };
  // 5. Próximo item do cronograma (atrasados primeiro, depois prioridade).
  const pend = i.items.filter((x) => x.state !== "completed" && x.state !== "blocked" && x.day <= i.today)
    .sort((a, b) => a.day.localeCompare(b.day) || (b.priority ?? 0) - (a.priority ?? 0));
  const it = pend[0] ?? i.items.filter((x) => x.state !== "completed" && x.state !== "blocked").sort((a, b) => a.day.localeCompare(b.day))[0];
  if (it) return { kind: "plan_item", title: it.title, subtitle: it.discipline ?? "", journeyId: it.journey_id, nodeId: it.node_id, itemId: it.id, itemKind: it.kind, minutes: it.minutes, reason: it.day < i.today ? "Atividade atrasada do seu cronograma." : "Próxima atividade do seu cronograma." };
  if (open) return { kind: "lesson_resume", title: open.title, subtitle: open.discipline, journeyId: open.journey_id, nodeId: open.node_id, lessonId: open.id, minutes: 20, reason: "Aula pronta para começar." };
  return null;
}

export function addDays(d: string, n: number) { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
