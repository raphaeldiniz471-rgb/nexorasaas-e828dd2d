/**
 * Nexora Education — núcleo determinístico (sem IA externa).
 * Orchestrator (máquina de estados), Question Validator, Evaluation Engine,
 * Learning Memory (domínio + repetição espaçada), Adaptive Engine e Planner.
 */

export const JOURNEY_STATES = [
  "NEW", "GOAL_IDENTIFIED", "DIAGNOSIS_PENDING", "DIAGNOSIS_RUNNING", "PROFILE_CREATED",
  "CURRICULUM_READY", "PLAN_READY", "LESSON_READY", "LESSON_IN_PROGRESS", "PRACTICE_PENDING",
  "ASSESSMENT_PENDING", "ASSESSMENT_IN_PROGRESS", "REVIEW_PENDING", "SUBMITTED", "LOCKED",
  "EVALUATING", "EVALUATED", "MASTERY_UPDATED", "NEXT_ACTION_SELECTED", "COMPLETED",
] as const;
export type JourneyState = (typeof JOURNEY_STATES)[number];

/** Dependências: um estado só pode ser alcançado a partir destes. */
const ALLOWED: Record<JourneyState, JourneyState[]> = {
  NEW: [],
  GOAL_IDENTIFIED: ["NEW"],
  CURRICULUM_READY: ["GOAL_IDENTIFIED"],
  DIAGNOSIS_PENDING: ["CURRICULUM_READY"],
  DIAGNOSIS_RUNNING: ["DIAGNOSIS_PENDING"],
  PROFILE_CREATED: ["DIAGNOSIS_RUNNING", "DIAGNOSIS_PENDING", "CURRICULUM_READY"],
  PLAN_READY: ["PROFILE_CREATED", "MASTERY_UPDATED", "NEXT_ACTION_SELECTED"],
  LESSON_READY: ["PLAN_READY", "NEXT_ACTION_SELECTED"],
  LESSON_IN_PROGRESS: ["LESSON_READY", "LESSON_IN_PROGRESS"],
  PRACTICE_PENDING: ["LESSON_IN_PROGRESS"],
  ASSESSMENT_PENDING: ["PRACTICE_PENDING", "NEXT_ACTION_SELECTED", "PLAN_READY"],
  REVIEW_PENDING: ["NEXT_ACTION_SELECTED", "PLAN_READY"],
  ASSESSMENT_IN_PROGRESS: ["ASSESSMENT_PENDING", "REVIEW_PENDING", "PRACTICE_PENDING", "DIAGNOSIS_RUNNING"],
  SUBMITTED: ["ASSESSMENT_IN_PROGRESS"],
  LOCKED: ["SUBMITTED"],
  EVALUATING: ["LOCKED"],
  EVALUATED: ["EVALUATING"],
  MASTERY_UPDATED: ["EVALUATED"],
  NEXT_ACTION_SELECTED: ["MASTERY_UPDATED", "PLAN_READY"],
  COMPLETED: ["NEXT_ACTION_SELECTED"],
};

export function canTransition(from: JourneyState, to: JourneyState): boolean {
  return ALLOWED[to]?.includes(from) ?? false;
}

export function assertTransition(from: JourneyState, to: JourneyState) {
  if (!canTransition(from, to)) throw new Error(`Etapa fora de ordem: ${from} → ${to}`);
}

/* ───────── Question model + validator ───────── */
export type QuestionType = "multiple_choice" | "true_false" | "short_answer" | "essay";
export type DraftQuestion = {
  type: QuestionType;
  stem: string;
  options: string[];
  correct: string;
  explanation: string;
  hint: string;
  criteria: string[];
  topic: string;
  difficulty: number;
  source?: string;
};

export const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

export type ValidationReport = { ok: boolean; issues: string[] };

export function validateQuestion(q: DraftQuestion, scopeTerms: string[] = []): ValidationReport {
  const issues: string[] = [];
  if (q.stem.trim().length < 15) issues.push("enunciado curto");
  if (!q.correct.trim()) issues.push("sem resposta correta");
  if (q.type === "multiple_choice") {
    const n = q.options.map(norm);
    if (q.options.length !== 5) issues.push("a questão deve ter cinco alternativas");
    if (new Set(n).size !== n.length) issues.push("alternativas repetidas");
    const hits = n.filter((o) => o === norm(q.correct)).length;
    if (hits === 0) issues.push("resposta correta ausente nas alternativas");
    if (hits > 1) issues.push("duas respostas corretas");
    if (n.some((o) => !o)) issues.push("alternativa vazia");
  }
  if (q.type === "true_false" && !["verdadeiro", "falso"].includes(norm(q.correct))) issues.push("gabarito V/F inválido");
  if ((q.type === "multiple_choice" || q.type === "short_answer") && norm(q.stem).includes(norm(q.correct)) && norm(q.correct).length > 2)
    issues.push("enunciado entrega a resposta");
  if (q.type === "essay" && q.criteria.length < 2) issues.push("critérios de correção insuficientes");
  const math = q.stem.match(/(\d+)\s*([+\-x×*])\s*(\d+)\s*=\s*\?/);
  if (math) {
    const a = +math[1], b = +math[3];
    const r = math[2] === "+" ? a + b : math[2] === "-" ? a - b : a * b;
    if (String(r) !== q.correct.trim()) issues.push("gabarito matemático incorreto");
  }
  if (scopeTerms.length && !scopeTerms.some((t) => norm(q.stem + " " + q.explanation).includes(norm(t)))) issues.push("fora do escopo");
  return { ok: issues.length === 0, issues };
}

/* ───────── Evaluation Engine ───────── */
export type Graded = { correct: boolean; points: number; feedback: string };

export function gradeAnswer(q: { type: QuestionType; correct: string; criteria: string[]; explanation?: string | null }, answer: string | null | undefined): Graded {
  const a = norm(answer ?? "");
  if (!a) return { correct: false, points: 0, feedback: "Não respondida." };
  if (q.type === "multiple_choice" || q.type === "true_false") {
    const ok = a === norm(q.correct);
    return { correct: ok, points: ok ? 1 : 0, feedback: ok ? "Correto." : `Incorreto. Resposta esperada: ${q.correct}.${q.explanation ? " " + q.explanation : ""}` };
  }
  if (q.type === "short_answer") {
    const exp = norm(q.correct);
    const ok = a === exp || (exp.length > 3 && (a.includes(exp) || levenshtein(a, exp) <= Math.max(1, Math.floor(exp.length / 6))));
    return { correct: ok, points: ok ? 1 : 0, feedback: ok ? "Correto." : `Resposta esperada: ${q.correct}.` };
  }
  // essay: cobertura de conceitos esperados + extensão mínima + coerência básica
  const crit = q.criteria.map(norm).filter(Boolean);
  const covered = crit.filter((c) => c.split(" ").filter((w) => w.length > 3).some((w) => a.includes(w)));
  const lenOk = a.split(" ").length >= 25 ? 1 : a.split(" ").length / 25;
  const pts = Math.round(((covered.length / Math.max(1, crit.length)) * 0.8 + lenOk * 0.2) * 100) / 100;
  const missing = q.criteria.filter((_, i) => !covered.includes(crit[i]));
  return {
    correct: pts >= 0.6,
    points: pts,
    feedback: `Conceitos abordados: ${covered.length}/${crit.length}.${missing.length ? " Faltou desenvolver: " + missing.join("; ") + "." : " Resposta completa."}`,
  };
}

function levenshtein(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/* ───────── Learning Memory: domínio + repetição espaçada (SM-2) ───────── */
export type MasteryRow = { mastery: number; attempts: number; correct: number; error_streak: number; interval_days: number; ease: number };

export function updateMastery(m: MasteryRow, results: boolean[], now = new Date()) {
  const attempts = m.attempts + results.length;
  const correct = m.correct + results.filter(Boolean).length;
  const rate = results.length ? results.filter(Boolean).length / results.length : 0;
  // média móvel ponderada: evidência recente pesa 60%
  const mastery = Math.round((m.attempts ? m.mastery * 0.4 + rate * 100 * 0.6 : rate * 100) * 10) / 10;
  const q = Math.round(rate * 5);
  const ease = Math.max(1.3, m.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  const interval = q < 3 ? 1 : m.interval_days <= 1 ? 3 : Math.round(m.interval_days * ease);
  const error_streak = rate < 0.6 ? m.error_streak + 1 : 0;
  const estimated_level = mastery >= 85 ? "avancado" : mastery >= 60 ? "intermediario" : mastery >= 30 ? "basico" : "iniciante";
  const next_intervention = rate < 0.4
    ? { action: "prerequisite", reason: "lacuna fundamental", difficulty: Math.max(1, Math.ceil(mastery / 30)) }
    : rate < 0.7
      ? { action: "guided_practice", reason: "domínio parcial", difficulty: Math.max(1, Math.ceil(mastery / 25)) }
      : { action: "advance", reason: "domínio consistente", difficulty: mastery >= 85 ? 4 : 3 };
  return { mastery, attempts, correct, ease, interval_days: interval, error_streak, estimated_level, next_intervention, last_studied_at: now.toISOString(), next_review_at: new Date(now.getTime() + interval * 86400000).toISOString() };
}

/* ───────── Adaptive Engine ───────── */
export type NodeState = { node_id: string; title: string; mastery: number; attempts: number; error_streak: number; next_review_at: string | null; self_difficulty?: number | null };
export type NextAction =
  | { action: "lesson"; node_id: string; title: string; reason: string; strategy: "padrao" | "simplificada" | "aprofundada" }
  | { action: "review"; node_id: string; title: string; reason: string }
  | { action: "exercise"; node_id: string; title: string; reason: string }
  | { action: "simulation"; reason: string }
  | { action: "completed"; reason: string };

export function decideNext(nodes: NodeState[], now = new Date(), lessonsDone = new Set<string>()): NextAction {
  const due = nodes.filter((n) => n.attempts > 0 && n.next_review_at && new Date(n.next_review_at) <= now).sort((a, b) => a.mastery - b.mastery);
  const recurring = nodes.filter((n) => n.error_streak >= 2).sort((a, b) => b.error_streak - a.error_streak);
  if (recurring[0]) return { action: "lesson", node_id: recurring[0].node_id, title: recurring[0].title, reason: "Erro recorrente: nova explicação com outra abordagem, depois novos exercícios.", strategy: "simplificada" };
  if (due[0]) return { action: "review", node_id: due[0].node_id, title: due[0].title, reason: `Revisão programada (domínio ${Math.round(due[0].mastery)}%).` };
  const untaught = nodes.filter((n) => !lessonsDone.has(n.node_id)).sort((a, b) => (b.self_difficulty ?? 0) - (a.self_difficulty ?? 0) || a.mastery - b.mastery);
  if (untaught[0]) {
    const n = untaught[0];
    return { action: "lesson", node_id: n.node_id, title: n.title, reason: n.mastery >= 80 ? "Domínio alto no diagnóstico: aula aprofundada." : "Próximo assunto do plano.", strategy: n.mastery >= 80 ? "aprofundada" : (n.self_difficulty ?? 0) >= 3 ? "simplificada" : "padrao" };
  }
  const weak = nodes.filter((n) => n.mastery < 70).sort((a, b) => a.mastery - b.mastery);
  if (weak[0]) return { action: "exercise", node_id: weak[0].node_id, title: weak[0].title, reason: `Reforço: domínio ${Math.round(weak[0].mastery)}% abaixo da meta de 70%.` };
  const avg = nodes.reduce((s, n) => s + n.mastery, 0) / Math.max(1, nodes.length);
  if (avg >= 85) return { action: "completed", reason: "Domínio geral acima de 85%." };
  return { action: "simulation", reason: "Todos os assuntos estudados: hora do simulado completo." };
}

/* ───────── Planner ───────── */
export type PlanItem = { day: string; kind: "lesson" | "exercise" | "review" | "simulation"; node_id: string | null; title: string; minutes: number };

/** Durações oficiais do curso e sua intensidade (minutos/dia e nº de simulados). */
export const COURSE_DURATIONS = [30, 60, 120, 180] as const;
const INTENSITY: Record<number, { minutesPerDay: number; simulations: number; label: string }> = {
  30: { minutesPerDay: 180, simulations: 3, label: "Intensivo" },
  60: { minutesPerDay: 120, simulations: 4, label: "Intensivo" },
  120: { minutesPerDay: 75, simulations: 6, label: "Moderado" },
  180: { minutesPerDay: 50, simulations: 8, label: "Leve" },
};
export const normalizeCourseDuration = (days?: number | null) =>
  COURSE_DURATIONS.reduce((best, d) => (Math.abs(d - (days ?? 30)) < Math.abs(best - (days ?? 30)) ? d : best), 30 as number);
export const courseIntensity = (days?: number | null) => { const d = normalizeCourseDuration(days); return { days: d, ...INTENSITY[d] }; };
/** Dias de liberação: distribuídos igualmente; o último cai no último dia do curso. */
export const simulationUnlockDays = (days?: number | null) => { const c = courseIntensity(days); return Array.from({ length: c.simulations }, (_, i) => Math.round((c.days / c.simulations) * (i + 1))); };

export const simulationSlotsForDuration = (days: number) => Math.min(3, Math.max(0, Math.floor(days / 10)));

export function simulationAccess(startDate: string, now = new Date(), existingSlots: number[] = [], durationDays: number | null = 30) {
  const start = new Date(`${startDate}T12:00:00Z`);
  const current = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12));
  const courseDay = Math.max(1, Math.floor((current.getTime() - start.getTime()) / 86400000) + 1);
  const days = simulationUnlockDays(durationDays);
  const total = days.length;
  const unlocked = days.filter((d) => d <= courseDay).length;
  const used = new Set(existingSlots.filter((slot) => slot >= 1 && slot <= total));
  const nextSlot = days.map((_, i) => i + 1).find((slot) => slot <= unlocked && !used.has(slot)) ?? null;
  const nextUnlockDay = days.find((day) => day > courseDay) ?? null;
  return { courseDay, unlocked, used: used.size, total, nextSlot, nextUnlockDay, days };
}

export function buildPlan(nodes: NodeState[], opts: { start?: Date; examDate?: string | null; minutesPerDay?: number; lessonsDone?: Set<string> }): PlanItem[] {
  const start = opts.start ?? new Date();
  const mpd = Math.max(20, opts.minutesPerDay ?? 60);
  const done = opts.lessonsDone ?? new Set<string>();
  const exam = opts.examDate ? new Date(opts.examDate) : null;
  const totalDays = exam ? Math.max(3, Math.ceil((exam.getTime() - start.getTime()) / 86400000)) : 28;
  // prioridade: dificuldade declarada + baixo domínio
  const ordered = [...nodes].sort((a, b) => (b.self_difficulty ?? 0) * 20 + (100 - b.mastery) - ((a.self_difficulty ?? 0) * 20 + (100 - a.mastery)));
  const queue: Omit<PlanItem, "day">[] = [];
  for (const n of ordered) {
    if (!done.has(n.node_id)) queue.push({ kind: "lesson", node_id: n.node_id, title: `Aula: ${n.title}`, minutes: Math.min(mpd, 40) });
    queue.push({ kind: "exercise", node_id: n.node_id, title: `Exercícios: ${n.title}`, minutes: 20 });
    if (n.mastery < 70) queue.push({ kind: "review", node_id: n.node_id, title: `Revisão: ${n.title}`, minutes: 15 });
  }
  const out: PlanItem[] = [];
  let day = 0, used = 0;
  const dayStr = (d: number) => new Date(start.getTime() + d * 86400000).toISOString().slice(0, 10);
  for (const item of queue) {
    if (used + item.minutes > mpd) { day++; used = 0; }
    out.push({ ...item, day: dayStr(day) });
    used += item.minutes;
  }
  if (exam) {
    const unlock = simulationUnlockDays(totalDays);
    unlock.forEach((d, i) => out.push({ day: dayStr(d - 1), kind: "simulation", node_id: null, title: `Simulado ${i + 1} de ${unlock.length}`, minutes: mpd }));
  } else for (let slot = 1; slot <= simulationSlotsForDuration(Math.max(totalDays, day + 1)); slot++) {
    out.push({ day: dayStr(slot * 10 - 1), kind: "simulation", node_id: null, title: `Simulado ${slot} de 3`, minutes: mpd });
  }
  out.sort((a, b) => a.day.localeCompare(b.day) || (a.kind === "simulation" ? 1 : -1));
  return out;
}

export function pct(score: number, max: number) {
  return max ? Math.round((score / max) * 1000) / 10 : 0;
}

/** Simulado oficial: 60 questões, 3h30 (210 s por questão). */
export const SIMULATION_QUESTIONS = 60;
export const SIMULATION_SECONDS_PER_QUESTION = 210;
/** Divide `total` proporcionalmente aos pesos (maiores restos); soma exata, cada peso positivo recebe ≥1 quando possível. */
export function splitProportional(weights: number[], total: number): number[] {
  const w = weights.map((x) => (Number.isFinite(x) && x > 0 ? x : 1));
  const sum = w.reduce((a, b) => a + b, 0) || 1;
  const raw = w.map((x) => (x / sum) * total);
  const out = raw.map(Math.floor);
  if (total >= w.length) out.forEach((v, i) => { if (v === 0) out[i] = 1; });
  let diff = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, rem: r - Math.floor(r) })).sort((a, b) => b.rem - a.rem);
  for (let k = 0; diff > 0; k++, diff--) out[order[k % order.length].i]++;
  for (let k = order.length - 1; diff < 0; k = (k - 1 + order.length) % order.length) if (out[order[k].i] > 1) { out[order[k].i]--; diff++; }
  return out;
}
/** Distribui as questões de cada matéria entre seus tópicos (rodízio), sem exceder o total. */
export function simulationSlots<T>(bp: { questions: number; topics: T[] }[]): { node: T; count: number }[] {
  const slots: { node: T; count: number }[] = [];
  for (const b of bp) {
    if (!b.topics.length) continue;
    const per = splitProportional(b.topics.map(() => 1), b.questions);
    b.topics.forEach((t, i) => { if (per[i] > 0) slots.push({ node: t, count: per[i] }); });
  }
  return slots;
}
