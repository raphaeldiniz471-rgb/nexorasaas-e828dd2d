/**
 * Contrato de intenção: transforma a mensagem numa estrutura interna
 * (objetivo, área, matéria, prazo, ferramenta, próxima ação). Determinístico.
 * Uso exclusivamente interno — nunca exibido ao usuário.
 */
const n = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

export type IntentContract = {
  intent: "exam_preparation" | "study" | "continue_study" | "review_errors" | "exercises" | "mock_exam" | "document_creation" | "task_creation" | "project_creation" | "other";
  goal: "enem" | "concurso" | "vestibular" | "prova_escolar" | "aprendizado" | null;
  domain: string | null;
  exam: string | null;
  subject: string | null;
  topic: string | null;
  urgency: "alta" | "media" | "baixa";
  deadline: string | null;
  quantity: number | null;
  requested_output: "pdf" | "apostila" | "slides" | "exercicios" | "simulado" | "aula" | "plano" | null;
  include_images: boolean;
  required_tool: "education" | "documents" | "slides" | "agenda" | "projects" | "chat";
  next_action: string;
};

const SUBJECTS: [RegExp, string][] = [
  [/\b(matematica|pa e pg|progress(ao|oes)|trigonometria|algebra|geometria|funcoes|equac)/, "Matemática"],
  [/\b(quimica|estequiometria|ligac(ao|oes) quimicas?)/, "Química"],
  [/\b(fisica|cinematica|dinamica|eletricidade)/, "Física"],
  [/\b(portugues|gramatica|interpretacao de texto|literatura)/, "Português"],
  [/\b(historia)/, "História"],
  [/\b(geografia)/, "Geografia"],
  [/\b(biologia|genetica|citologia|ecologia)/, "Biologia"],
  [/\b(redacao)/, "Redação"],
  [/\b(ingles|espanhol)/, "Idiomas"],
  [/\b(direito (administrativo|constitucional|penal))/, "Direito"],
];

const EXAMS: [RegExp, string, string][] = [
  [/\bguarda municipal\b/, "Guarda Municipal", "segurança pública"],
  [/\b(policia (militar|civil|federal)|pm|prf|pf)\b/, "Polícia", "segurança pública"],
  [/\b(inss|receita federal|tribunal|trt|tre|tj)\b/, "Concurso público", "administração pública"],
];

const WEEKDAYS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];

export function parseDeadline(t: string, now = new Date()): string | null {
  const d = new Date(now);
  if (/\bamanha\b/.test(t)) { d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); }
  if (/\bhoje\b/.test(t)) return d.toISOString().slice(0, 10);
  const m = t.match(/\b(domingo|segunda|terca|quarta|quinta|sexta|sabado)(-feira)?\b/);
  if (m) {
    const target = WEEKDAYS.indexOf(m[1]);
    const diff = (target - d.getDay() + 7) % 7 || 7;
    d.setDate(d.getDate() + diff);
    return d.toISOString().slice(0, 10);
  }
  const dm = t.match(/\b(\d{1,2})\/(\d{1,2})\b/);
  if (dm) {
    const x = new Date(Date.UTC(d.getFullYear(), Number(dm[2]) - 1, Number(dm[1])));
    if (x < d) x.setUTCFullYear(x.getUTCFullYear() + 1);
    return x.toISOString().slice(0, 10);
  }
  return null;
}

export function buildIntentContract(message: string, now = new Date()): IntentContract {
  const t = n(message);
  const subject = SUBJECTS.find(([r]) => r.test(t))?.[1] ?? null;
  const examHit = EXAMS.find(([r]) => r.test(t));
  const deadline = parseDeadline(t, now);
  const q = t.match(/\b(\d{1,3})\s+(exercicios|questoes|perguntas)\b/);
  const include_images = /\bcom (imagens?|fotos?|figuras?|ilustrac)/.test(t);
  const days = deadline ? (Date.parse(deadline) - now.getTime()) / 864e5 : null;
  const urgency: IntentContract["urgency"] = days !== null && days <= 3 ? "alta" : days !== null && days <= 14 ? "media" : "baixa";
  const topicMatch = t.match(/\b(?:sobre|de|estudar|aprender|revisar)\s+(.+?)(?:\s+com\s+.*|\s+para\s+.*)?$/);
  const base: IntentContract = {
    intent: "other", goal: null, domain: examHit?.[2] ?? null, exam: examHit?.[1] ?? null, subject,
    topic: topicMatch?.[1] ?? null, urgency, deadline, quantity: q ? Math.min(50, Number(q[1])) : null,
    requested_output: null, include_images, required_tool: "chat", next_action: "answer",
  };

  if (/\b(pdf|apostila|e-?book|slides?|documento)\b/.test(t) && /\b(cri|ger|fa[cz]|mont|elabor|quero|preciso)/.test(t)) {
    const slides = /slide|apresentacao/.test(t);
    return { ...base, intent: "document_creation", requested_output: /apostila/.test(t) ? "apostila" : slides ? "slides" : "pdf", required_tool: slides ? "slides" : "documents", next_action: slides ? "generate_presentation" : "generate_document" };
  }
  if (/\b(tarefa|lembrete|agend|compromisso)\b/.test(t) && /\b(cri|agend|adicion|marc|lembr)/.test(t)) {
    return { ...base, intent: "task_creation", required_tool: "agenda", next_action: "create_task" };
  }
  if (/\b(revisar|revisao)\b.*\b(errei|erros)\b/.test(t)) return { ...base, intent: "review_errors", required_tool: "education", next_action: "start_review" };
  if (/\b(continuar|continue|retomar)\b.*\b(estud|aula)/.test(t)) return { ...base, intent: "continue_study", required_tool: "education", next_action: "resume_active_study" };
  if (/\bsimulado\b/.test(t)) return { ...base, intent: "mock_exam", requested_output: "simulado", goal: /\benem\b/.test(t) ? "enem" : examHit ? "concurso" : null, required_tool: "education", next_action: "create_mock_exam" };
  if (/\b(exercicios?|questoes)\b/.test(t)) return { ...base, intent: "exercises", requested_output: "exercicios", required_tool: "education", next_action: "create_exercise_ladder" };
  const goal: IntentContract["goal"] = /\benem\b/.test(t) ? "enem" : examHit || /\bconcurso\b/.test(t) ? "concurso" : /\bvestibular\b/.test(t) ? "vestibular" : /\bprova\b/.test(t) ? "prova_escolar" : null;
  if (goal) return { ...base, intent: "exam_preparation", goal, required_tool: "education", requested_output: "plano", next_action: "diagnostic_assessment" };
  if (/\b(estudar|aprender|me ensin|ensine|aula)\b/.test(t)) return { ...base, intent: "study", goal: "aprendizado", required_tool: "education", requested_output: "aula", next_action: subject ? "diagnostic_assessment" : "ask_subject" };
  if (/\b(projeto|site)\b/.test(t) && /\bcri/.test(t)) return { ...base, intent: "project_creation", required_tool: "projects", next_action: "open_project_builder" };
  return base;
}
