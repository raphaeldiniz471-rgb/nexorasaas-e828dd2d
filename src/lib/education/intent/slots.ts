/** Coleta progressiva de contexto: uma pergunta por vez, pulando o que já é conhecido. */
import { normalize } from "./normalize";
import { parseAvailability, parseDeadline, parseExperience, parseGoal, parseLevel, SUBJECT_PARTS, type Availability, type Entities } from "./entities";

export type Profile = {
  target_key: string; target_label: string; category: string;
  goal?: string | null; target_course?: string | null; experience?: string | null; declared_level?: string | null;
  availability?: Availability | null; minutes_per_day?: number | null; deadline?: string | null; no_deadline?: boolean | null;
  difficulties?: { subject?: string; part?: string; at?: string }[] | null; field_sources?: Record<string, string> | null;
  preferences?: Record<string, unknown> | null;
};

export type SlotId = "first_subject" | "hard_part" | "goal" | "experience" | "level" | "time" | "deadline";
/** Obrigatório a cada novo pedido de estudo: o que estudar primeiro e onde está a dificuldade. Nada é presumido. */
export const SLOT_ORDER: SlotId[] = ["first_subject", "hard_part"];

export function missingSlots(p: Profile): SlotId[] {
  const pr = p.preferences ?? {};
  return SLOT_ORDER.filter((s) =>
    s === "first_subject" ? !pr.first_subject
    : s === "hard_part" ? !pr.hard_part
    : s === "goal" ? !p.goal
    : s === "experience" ? !p.experience
    : s === "level" ? !p.declared_level
    : s === "time" ? !(p.minutes_per_day || p.availability?.varies)
    : !(p.deadline || p.no_deadline));
}

/** Uma matéria/tema explícito já responde a primeira pergunta; dificuldade só é indispensável em preparação ampla. */
export function applyExplicitStudyContext(p: Profile, entities: Entities): Profile {
  const subject = entities.subjects[0] ?? entities.topic;
  const hardPart = entities.difficulty?.part ?? entities.subtopic;
  return {
    ...p,
    preferences: {
      ...(p.preferences ?? {}),
      ...(subject ? { first_subject: subject } : {}),
      ...(hardPart ? { hard_part: hardPart } : {}),
      ...(entities.objective ? { learning_objective: entities.objective } : {}),
    },
  };
}

export function question(slot: SlotId, p: Profile): { text: string; options: string[] } {
  const L = p.target_label;
  switch (slot) {
    case "first_subject": return { text: `Qual assunto ou matéria de ${L} você quer estudar primeiro?`, options: p.category === "concurso" ? ["Português", "Matemática", "Legislação", "Informática"] : ["Matemática", "Português", "Redação", "Biologia", "Química", "Física", "História", "Geografia"] };
    case "hard_part": { const sub = String(p.preferences?.first_subject ?? "esse assunto"); return { text: `Em ${sub}, com o que você tem mais dificuldade?`, options: (SUBJECT_PARTS[sub] ?? []).slice(0, 5).map((x) => x.replace("matematica basica", "Matemática básica").replace("algebra", "Álgebra").replace("funcoes", "Funções").replace("interpretacao de problemas", "Interpretação de problemas").replace("interpretacao", "Interpretação").replace("gramatica", "Gramática").replace("concordancia", "Concordância").replace("regencia", "Regência").replace(/^./, (c) => c.toUpperCase())).concat(["Não sei, quero começar do início"]) }; }
    case "goal": return { text: `Qual é o seu principal objetivo com ${L}?`, options: p.category === "concurso" ? ["Ser aprovado(a)", "Treinar para a prova", "Melhorar matérias específicas", "Ainda não sei"] : ["Entrar na faculdade", "Aumentar minha nota", "Conseguir uma nota específica", "Treinar para a prova", "Melhorar minhas matérias", "Ainda não sei"] };
    case "experience": return { text: `Você já estudou para ${L} antes?`, options: ["Nunca", "Pouco", "Já estudei bastante", "Já fiz a prova", "Estou estudando atualmente"] };
    case "level": return { text: "Como você considera seu nível hoje?", options: ["Iniciante", "Básico", "Intermediário", "Avançado", "Não sei"] };
    case "time": return { text: "Quanto tempo você consegue estudar por dia?", options: ["30 minutos", "1 hora", "2 horas", "3 horas", "4 horas ou mais", "Varia conforme o dia"] };
    case "deadline": return { text: "Você tem uma data ou prova específica em mente?", options: ["Não tenho data definida"] };
  }
}

/** Aplica ao perfil tudo que a mensagem contém (resposta ao slot pendente E informações extras). */
export function absorb(p: Profile, message: string, ents: Entities, pending: SlotId | null, now = new Date()): { profile: Profile; filled: string[] } {
  const n = normalize(message);
  const out: Profile = { ...p, field_sources: { ...(p.field_sources ?? {}) } };
  const filled: string[] = [];
  const set = <K extends keyof Profile>(k: K, v: Profile[K], src = "explicit") => { if (v == null || v === "") return; (out as any)[k] = v; out.field_sources![k as string] = src; filled.push(k as string); };

  if (pending === "first_subject" && n.length > 1) {
    const sub = ents.subjects[0] ?? message.trim().replace(/^(quero|comecar|começar|estudar|por|pela|pelo|com|em|de)\s+/i, "").slice(0, 60);
    out.preferences = { ...(out.preferences ?? {}), first_subject: sub.charAt(0).toUpperCase() + sub.slice(1) }; filled.push("first_subject");
    return { profile: out, filled };
  }
  if (pending === "hard_part" && n.length > 1) {
    const none = /\b(nao sei|nenhum|nenhuma|nada|do inicio|do zero|tudo)\b/.test(n);
    out.preferences = { ...(out.preferences ?? {}), hard_part: none ? "__inicio__" : message.trim().slice(0, 80) }; filled.push("hard_part");
    return { profile: out, filled };
  }
  const g = ents.goal ? { goal: ents.goal, course: ents.course } : pending === "goal" ? parseGoal(n) : {};
  if (g.goal) set("goal", g.goal);
  if (g.course || ents.course) set("target_course", g.course ?? ents.course);
  if (pending === "goal" && !g.goal && n.length > 2 && !/\?/.test(message) && !/^(o que|como|por que|qual|quem|quando|onde)\b/.test(n) && !/\b(dificuldade|nao entendi|nao consigo)\b/.test(n)) set("goal", message.trim().slice(0, 120));

  const ex = pending === "experience" ? parseExperience(n) : /\b(nunca estudei|ja fiz a prova|ja prestei|estou estudando)\b/.test(n) ? parseExperience(n) : undefined;
  if (ex) set("experience", ex);

  const lv = pending === "level" ? parseLevel(n) : /\b(sou|estou|nivel)\s+(iniciante|basico|intermediario|avancado)\b/.test(n) ? parseLevel(n) : undefined;
  if (lv) set("declared_level", lv);

  const av = ents.availability ?? (pending === "time" ? parseAvailability(n) : undefined);
  if (av) { set("availability", av); set("minutes_per_day", av.weekday ?? av.saturday ?? av.sunday ?? null); }

  const dl = ents.deadline ? { deadline: ents.deadline } : pending === "deadline" ? parseDeadline(n, now) : {};
  if (dl.deadline) { set("deadline", dl.deadline); out.no_deadline = false; }
  else if ((dl as { none?: boolean }).none) { out.no_deadline = true; filled.push("no_deadline"); }

  if (ents.difficulty?.subject) {
    out.difficulties = [...(p.difficulties ?? []).filter((d) => !(d.subject === ents.difficulty!.subject && d.part === ents.difficulty!.part)), { ...ents.difficulty, at: now.toISOString() }];
    filled.push("difficulties");
  }
  return { profile: out, filled };
}

export function needsDiagnostic(p: Profile, hasMasteryHistory: boolean) {
  if (hasMasteryHistory) return false;
  return !p.declared_level || ["Não sei", "Iniciante", "Básico", "Intermediário", "Avançado"].includes(p.declared_level);
}

export function difficultyFollowUp(subject: string): string {
  const parts = SUBJECT_PARTS[subject];
  if (!parts) return `Entendi. Em ${subject}, qual parte está mais difícil para você?`;
  const pretty = parts.slice(0, 5).map((x) => x.replace("matematica basica", "matemática básica").replace("algebra", "álgebra").replace("funcoes", "funções").replace("interpretacao", "interpretação").replace("gramatica", "gramática").replace("concordancia", "concordância").replace("regencia", "regência"));
  return `Entendi. Você sente mais dificuldade em qual parte de ${subject}: ${pretty.slice(0, -1).join(", ")} ou ${pretty.at(-1)}?`;
}

export function describeAvailability(a?: Availability | null) {
  if (!a) return "";
  const f = (m?: number) => (m == null ? "" : m % 60 === 0 ? `${m / 60}h` : m > 60 ? `${Math.floor(m / 60)}h${m % 60}` : `${m} min`);
  const parts = [a.weekday != null ? `seg–sex ${f(a.weekday)}` : "", a.saturday != null ? `sábado ${f(a.saturday)}` : "", a.sunday != null ? `domingo ${f(a.sunday)}` : "", a.varies ? "varia conforme o dia" : ""].filter(Boolean);
  return parts.join(", ");
}
