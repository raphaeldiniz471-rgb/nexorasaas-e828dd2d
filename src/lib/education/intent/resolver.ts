/**
 * Resolver: combina sinais do léxico + entidades + contexto (slot pendente, última intenção)
 * + memória (jornada/perfil) e produz intenções ordenadas com confiança.
 */
import { DELEGATED, FAM, INTENT_DEFS, PREPARE } from "./lexicon";
import { extractEntities, type Entities } from "./entities";
import { normalize } from "./normalize";

export type ResolverContext = {
  pendingSlot?: string | null;
  lastIntent?: string | null;
  hasJourney?: boolean;
  inLesson?: boolean;
  inAttempt?: boolean;
  queue?: string[];
};

export type Resolution = {
  normalized: string;
  intents: { intent: string; score: number }[];
  primary: string | null;
  entities: Entities;
  confidence: { intent: number; entity: number; context: number };
  /** executar | usar contexto | perguntar | ignorar (não educacional) */
  decision: "execute" | "use_context" | "ask" | "ignore" | "delegate" | "slot_answer";
};

const EDU_ANCHOR = /\b(estud\w*|aula|prova|exame|enem|concurso|simulad\w*|exercicio\w*|questoes|revis\w*|materia|disciplina|vestibular|diagnostico|plano de estudo|cronograma|professor|aprender|treinar|praticar|nota|edital)\b/;

export function resolve(message: string, ctx: ResolverContext = {}, now = new Date()): Resolution {
  const normalized = normalize(message);
  const entities = extractEntities(message, now);
  const scores = new Map<string, number>();
  for (const def of INTENT_DEFS) {
    let s = 0;
    for (const sig of def.signals) if (sig.re.test(normalized)) s += sig.w;
    if (!s) continue;
    if (def.needsEntity && def.signals.length > 1 && def.signals.filter((g) => g.re.test(normalized)).length < 2 && !entities.target) s *= 0.4;
    scores.set(def.intent as string, s);
  }
  // Entidades reforçam preparação
  if (entities.target && (scores.has("START_STUDY") || FAM.study.test(normalized) || FAM.pass.test(normalized))) {
    const k = entities.target.category === "concurso" ? "PREPARE_FOR_CONTEST" : entities.target.category === "idioma" ? "LEARN_LANGUAGE" : entities.target.category === "certificacao" ? "PREPARE_FOR_CERTIFICATION" : "PREPARE_FOR_EXAM";
    scores.set(k, (scores.get(k) ?? 0) + 1.5);
  }
  // "me ajuda a estudar para ..." não é HELP puro
  if (scores.has("HELP") && normalized.split(" ").length > 4) scores.delete("HELP");
  // "quero revisar X" / "tenho dificuldade" + preparação: o alvo principal é a preparação
  // Contexto: resposta curta a um slot pendente
  const short = normalized.split(" ").length <= 14;
  let decision: Resolution["decision"] = "execute";
  const ordered = [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([intent, score]) => ({ intent, score }));

  // Multi-intenção em ordem de aparição ("estudar matemática e depois fazer um simulado")
  const seq = /\b(e depois|depois|em seguida|e entao|e ai)\b/.test(normalized);
  if (seq) {
    const pos = (i: string) => {
      const d = INTENT_DEFS.find((x) => x.intent === i);
      let best = Infinity;
      for (const s of d?.signals ?? []) { const m = normalized.match(s.re); if (m?.index != null) best = Math.min(best, m.index); }
      return best;
    };
    ordered.sort((a, b) => pos(a.intent) - pos(b.intent));
  }

  const top = ordered[0];
  const intentConf = top ? Math.min(1, top.score / 2) : 0;
  const entityConf = entities.target ? (entities.target.arbitrary ? 0.7 : 1) : entities.subjects.length ? 0.8 : 0;
  const contextConf = ctx.pendingSlot ? 0.9 : ctx.hasJourney ? 0.7 : 0.3;

  const lessonSlot = (ctx.pendingSlot === "first_subject" || ctx.pendingSlot === "hard_part") && !/\?\s*$/.test(message.trim()) && normalized.split(" ").length <= 14 && !(top && PREPARE.has(top.intent) && entities.target);
  if (lessonSlot) decision = "slot_answer";
  else if (ctx.pendingSlot && short && (!top || top.score < 2 || PREPARE.has(top.intent) === false && !["CONTINUE_STUDY", "CHANGE_SUBJECT", "SHOW_PROGRESS", "HELP"].includes(top.intent))) {
    decision = "slot_answer";
  } else if (!top) decision = "ignore";
  else if (DELEGATED.has(top.intent)) decision = "delegate";
  else if (intentConf < 0.5 && !EDU_ANCHOR.test(normalized)) decision = "ignore";
  else if (intentConf < 0.75) decision = ctx.hasJourney ? "use_context" : "ask";

  // Intenções contextuais só são educacionais se houver contexto educacional
  if (top && ["HELP", "SIMPLIFY_EXPLANATION", "CONTINUE_STUDY", "CHANGE_DIFFICULTY"].includes(top.intent) && !ctx.hasJourney && !ctx.lastIntent && decision !== "slot_answer") {
    if (top.intent === "HELP") decision = "execute"; // pergunta educada
    else if (top.intent === "CONTINUE_STUDY" && !/estud|aula/.test(normalized)) decision = "ignore";
    else if (top.intent === "SIMPLIFY_EXPLANATION") decision = "execute";
    else decision = "ignore";
  }
  return { normalized, intents: ordered, primary: top?.intent ?? null, entities, confidence: { intent: intentConf, entity: entityConf, context: contextConf }, decision };
}
