/**
 * Education Orchestrator — coordena os subcérebros e controla a jornada.
 * Escritas somente no servidor (service role) após verificação de dono.
 */
import { assertTransition, buildPlan, decideNext, gradeAnswer, pct, simulationAccess, updateMastery, type JourneyState, type NodeState, type QuestionType } from "./engine";
import { gradeSmart } from "./grading";
import { SIMULATION_QUESTIONS, simulationSlots } from "./engine";
import { composeLesson, LESSON_VERSION, validateLesson, curriculumFor, curriculumFromResearch, generateQuestions, researchOfficial, researchTopic, simulationBlueprint, understandGoal } from "./brains.server";
import { buildPedagogicalContract, detectSubject, difficultyFromMastery, interventionFor, type ErrorType } from "./pedagogy";

type DB = any;
async function admin(): Promise<DB> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function emit(db: DB, userId: string, journeyId: string | null, type: string, module: string, payload: Record<string, unknown> = {}, level = "info", latency_ms?: number) {
  await db.from("edu_events").insert({ user_id: userId, journey_id: journeyId, type, module, payload, level, latency_ms: latency_ms ?? null });
}

async function timed<T>(db: DB, userId: string, journeyId: string | null, module: string, op: string, fn: () => Promise<T>): Promise<T> {
  const t = Date.now();
  try {
    const r = await fn();
    await emit(db, userId, journeyId, `${module}.${op}`, module, {}, "info", Date.now() - t);
    return r;
  } catch (e) {
    await emit(db, userId, journeyId, `${module}.${op}.failed`, module, { error: (e as Error).message }, "error", Date.now() - t);
    throw e;
  }
}

async function ownJourney(db: DB, userId: string, journeyId: string) {
  const { data } = await db.from("edu_journeys").select("*").eq("id", journeyId).eq("user_id", userId).maybeSingle();
  if (!data) throw new Error("Jornada não encontrada.");
  return data;
}

async function setState(db: DB, j: { id: string; state: string; user_id: string }, to: JourneyState, strict = true) {
  if (strict) assertTransition(j.state as JourneyState, to);
  await db.from("edu_journeys").update({ state: to, updated_at: new Date().toISOString() }).eq("id", j.id);
  j.state = to;
}

async function materialFor(db: DB, userId: string, journeyId: string, node: { id: string; title: string }, context: string): Promise<string> {
  const { data } = await db.from("edu_sources").select("excerpt").eq("node_id", node.id).eq("kind", "material").maybeSingle();
  if (data?.excerpt) return data.excerpt;
  const r = await researchTopic(node.title, context);
  if (r.material) {
    await db.from("edu_sources").insert([
      { journey_id: journeyId, user_id: userId, node_id: node.id, kind: "material", title: node.title, excerpt: r.material.slice(0, 20000) },
      ...r.evidence.map((e) => ({ journey_id: journeyId, user_id: userId, node_id: node.id, kind: e.kind, title: e.title, url: e.url, excerpt: e.excerpt })),
    ]);
  }
  return r.material;
}

/* ───────── 1. Objetivo → pesquisa → currículo ───────── */
export async function startJourney(userId: string, message: string) {
  const db = await admin();
  const { data: existing } = await db.from("edu_journeys").select("id, goal, state").eq("user_id", userId).neq("state", "COMPLETED").order("updated_at", { ascending: false }).limit(5);
  const g = understandGoal(message);
  const same = (existing ?? []).find((e: { goal: string }) => e.goal.toLowerCase() === g.goal.toLowerCase());
  if (same) return { journeyId: same.id as string, resumed: true, goal: g.goal };

  const { data: j, error } = await db.from("edu_journeys").insert({ user_id: userId, goal: g.goal, category: g.category, exam_date: g.examDate, state: "NEW" }).select("*").single();
  if (error) throw error;
  await setState(db, j, "GOAL_IDENTIFIED");
  await emit(db, userId, j.id, "goal.created", "orchestrator", { goal: g.goal, category: g.category });

  const [official, template] = await Promise.all([
    g.category === "concurso" || g.category === "certificacao" || g.category === "vestibular" ? timed(db, userId, j.id, "research", "official", () => researchOfficial(g.goal)) : Promise.resolve({ evidence: [], conflict: null }),
    Promise.resolve(curriculumFor(g)),
  ]);
  const tree = template ?? (await timed(db, userId, j.id, "curriculum", "research_tree", () => curriculumFromResearch(g.goal)));
  if (official.evidence.length) {
    await db.from("edu_sources").insert(official.evidence.map((e, i) => ({ journey_id: j.id, user_id: userId, kind: e.kind, title: e.title, url: e.url, excerpt: e.excerpt, conflict: i === 0 ? official.conflict : null })));
    if (official.conflict) await emit(db, userId, j.id, "research.conflict", "research", { conflict: official.conflict }, "warn");
  }
  let pos = 0;
  for (const s of tree) {
    const { data: sub } = await db.from("edu_curriculum_nodes").insert({ journey_id: j.id, user_id: userId, kind: "subject", title: s.title, objective: s.objective, position: pos++, weight: s.topics.length }).select("id").single();
    let prev: string | null = null;
    for (const t of s.topics) {
      const { data: tn }: { data: any } = await db.from("edu_curriculum_nodes").insert({ journey_id: j.id, user_id: userId, parent_id: sub.id, kind: "topic", title: t.title, objective: t.objective, position: pos++, prerequisite_ids: prev ? [prev] : [] }).select("id").single();
      await db.from("edu_mastery").insert({ journey_id: j.id, user_id: userId, node_id: tn.id });
      prev = tn.id;
    }
  }
  await db.from("edu_journeys").update({ curriculum_confirmed: official.evidence.some((e) => e.kind === "official") }).eq("id", j.id);
  await setState(db, j, "CURRICULUM_READY");
  // Sem diagnóstico inicial: o plano nasce direto do currículo e se adapta pelos resultados reais.
  await setState(db, j, "PROFILE_CREATED");
  await emit(db, userId, j.id, "curriculum.ready", "curriculum", { subjects: tree.length });
  await recalcPlan(db, userId, j, "plano inicial");
  return { journeyId: j.id as string, resumed: false, goal: g.goal };
}

/* ───────── 2. Dificuldades → diagnóstico ───────── */
export async function startDiagnosis(userId: string, journeyId: string, difficulties: Record<string, number>, prefs: { minutesPerDay?: number; examDate?: string | null }) {
  const db = await admin();
  const j = await ownJourney(db, userId, journeyId);
  if (j.state !== "DIAGNOSIS_PENDING") throw new Error("O diagnóstico já foi iniciado.");
  for (const [nodeId, d] of Object.entries(difficulties)) await db.from("edu_mastery").update({ self_difficulty: Math.max(0, Math.min(3, d)) }).eq("journey_id", journeyId).eq("node_id", nodeId);
  await db.from("edu_journeys").update({ minutes_per_day: prefs.minutesPerDay ?? j.minutes_per_day, exam_date: prefs.examDate ?? j.exam_date }).eq("id", journeyId);
  const { data: topics } = await db.from("edu_curriculum_nodes").select("id,title").eq("journey_id", journeyId).eq("kind", "topic").order("position");
  await setState(db, j, "DIAGNOSIS_RUNNING");
  const assessmentId = await createAssessment(db, userId, j, "diagnostic", "Diagnóstico inicial", (topics ?? []).slice(0, 14), 1);
  const attempt = await startAttempt(userId, assessmentId);
  await setState(db, j, "ASSESSMENT_IN_PROGRESS");
  return { assessmentId, attemptId: attempt.attemptId };
}

/* ───────── Banco de questões reais → exercícios da aula ───────── */
const bnrm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function bankSlugFor(subject: string, topic: string): string | null {
  const t = bnrm(`${subject} ${topic}`);
  if (/portugu|interpreta|gramat|texto|redac|ortograf|concord|crase|pontua/.test(t)) return "portugues";
  if (/informat|computa|internet|seguranca da informacao|redes|software|python|dados/.test(t)) return "informatica";
  if (/raciocinio|logic|matemat|probabil|conjunt|proposic/.test(t)) return "raciocinio-logico";
  if (/constitucion/.test(t)) return "direito-constitucional";
  if (/administrativ/.test(t)) return "direito-administrativo";
  if (/direitos humanos/.test(t)) return "direitos-humanos";
  if (/legisla|transito|penal|ctb|contran|lei /.test(t)) return "legislacao";
  return null;
}
async function bankQuestionsFor(db: DB, journeyId: string, subject: string, topic: string, limit: number) {
  const slug = bankSlugFor(subject, topic);
  if (!slug) return [];
  const [{ data: rows }, { data: used }] = await Promise.all([
    db.from("edu_bank_questions").select("id,topic,difficulty,stem,options,origin,banca,concurso,ano,cargo,source_url,source_note,edu_bank_keys(correct,explanation)").eq("subject_slug", slug).eq("status", "active").in("origin", ["real", "adaptada"]).limit(400),
    db.from("edu_questions").select("tags").eq("journey_id", journeyId).limit(2000),
  ]);
  const seen = new Set<string>((used ?? []).flatMap((u: any) => (u.tags ?? []).filter((x: string) => x.startsWith("bank:")).map((x: string) => x.slice(5))));
  const words = bnrm(topic).split(/\W+/).filter((w) => w.length > 3);
  const scored = (rows ?? []).filter((r: any) => !seen.has(r.id) && r.edu_bank_keys).map((r: any) => {
    const hay = bnrm(`${r.topic} ${r.stem}`);
    return { r, score: words.filter((w) => hay.includes(w)).length * 2 + (r.origin === "real" ? 1 : 0) + Math.random() };
  }).sort((a: any, b: any) => b.score - a.score).slice(0, limit);
  return scored.map(({ r }: any) => {
    const key = Array.isArray(r.edu_bank_keys) ? r.edu_bank_keys[0] : r.edu_bank_keys;
    const opts = (r.options as { key: string; text: string }[]).map((o) => (o.text.length <= 12 ? o.text : `${o.key}) ${o.text}`));
    const idx = (r.options as { key: string }[]).findIndex((o) => o.key === key.correct);
    const origin = r.origin === "real" ? `${r.banca} – ${String(r.concurso).includes(String(r.ano)) ? r.concurso : `${r.concurso} ${r.ano}`}${r.cargo ? ` (${r.cargo})` : ""}` : /^Questão autoral Nexora/.test(r.source_note ?? "") ? "Questão Nexora no padrão da banca" : "Adaptada de questões oficiais";
    const isCE = opts.length === 2 && /certo/i.test(opts[0]);
    return { id: r.id as string, topic: r.topic as string, difficulty: r.difficulty as number, origin: r.origin as string, stem: `[${origin}]${isCE ? " Julgue o item a seguir." : ""}\n\n${r.stem}`, options: opts, correct: opts[Math.max(0, idx)], explanation: key.explanation as string, source: r.origin === "real" ? (r.source_url ?? origin) : (r.source_note ?? origin) };
  });
}

/* ───────── Assessment Brain: gerar + validar + persistir ───────── */
async function createAssessment(db: DB, userId: string, j: { id: string; goal: string }, kind: string, title: string, nodes: { id: string; title: string }[], perNodeArg: number | number[], types?: QuestionType[], blueprint: Record<string, unknown> = {}) {
  const t0 = Date.now();
  const qids: string[] = [];
  const mats = await Promise.all(nodes.map((n) => materialFor(db, userId, j.id, n, "").catch(() => "")));
  // Anti-repetição: nenhuma pergunta se repete para o aluno no curso (enunciado + resposta correta).
  const qkey = (stem: string, correct: string) => bnrm(`${stem}|${correct}`).replace(/\W+/g, " ").trim();
  const { data: prevQs } = await db.from("edu_questions").select("id,stem,edu_question_keys(correct_answer)").eq("journey_id", j.id).limit(3000);
  const seenQ = new Set<string>((prevQs ?? []).map((q: any) => { const k = Array.isArray(q.edu_question_keys) ? q.edu_question_keys[0] : q.edu_question_keys; return qkey(q.stem ?? "", k?.correct_answer ?? ""); }));
  const seenStem = new Set<string>((prevQs ?? []).map((q: any) => bnrm(q.stem ?? "")));
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const perNode = Array.isArray(perNodeArg) ? perNodeArg[i] ?? 1 : perNodeArg;
    const [{ data: node }, { data: mastery }] = await Promise.all([
      db.from("edu_curriculum_nodes").select("id,title,objective,parent_id").eq("id", n.id).single(),
      db.from("edu_mastery").select("mastery,estimated_level").eq("journey_id", j.id).eq("node_id", n.id).maybeSingle(),
    ]);
    const { data: parent } = node?.parent_id ? await db.from("edu_curriculum_nodes").select("title").eq("id", node.parent_id).maybeSingle() : { data: null };
    const contract = buildPedagogicalContract({ subject: parent?.title ?? n.title, topic: n.title, objective: node?.objective ?? `Compreender ${n.title}.`, measuredLevel: mastery?.estimated_level, mastery: Number(mastery?.mastery ?? 0), activity: kind === "simulation" ? "simulation" : kind === "review" ? "review" : kind === "work" ? "work" : "exercise", assessmentStyle: String((blueprint as { exam?: string }).exam ?? j.goal ?? "") || null });
    const appliedDifficulty = difficultyFromMastery(contract.mastery);
    const { sameSubject } = await import("./central");
    const subj = detectSubject(contract.subject, n.title);
    // Prioridade: questões REAIS de provas oficiais (e adaptadas delas) do banco compartilhado.
    const bank = await bankQuestionsFor(db, j.id, contract.subject, n.title, perNode);
    for (const b of bank) {
      const { data: row } = await db.from("edu_questions").insert({ user_id: userId, journey_id: j.id, node_id: n.id, topic: n.title, subtopic: b.topic, subject: contract.subject, skill: "compreensão e aplicação", difficulty: b.difficulty, question_type: "multiple_choice", learning_objective: contract.objective, stem: b.stem, options: b.options, validation_status: "approved", validation_report: { ok: true, bank: b.id }, pedagogical_metadata: { ...contract, appliedDifficulty, bankOrigin: b.origin }, source: b.source, tags: [kind, contract.subjectKey, `bank:${b.id}`] }).select("id").single();
      if (!row) continue;
      await db.from("edu_question_keys").insert({ question_id: row.id, correct_answer: b.correct, explanation: b.explanation, hint: "Leia o enunciado inteiro e identifique a palavra que define o julgamento.", criteria: [] });
      qids.push(row.id);
    }
    if (bank.length >= perNode) continue;
    const need = perNode - bank.length;
    // Regra crítica: descarta questões de outra disciplina e tenta nova geração uma vez.
    const fresh = (q: { stem: string; correct: string }) => { const k = qkey(q.stem, q.correct); if (seenQ.has(k) || (q.stem.length > 60 && !/^Sobre .*assinale/.test(q.stem) && seenStem.has(bnrm(q.stem)))) return false; seenQ.add(k); seenStem.add(bnrm(q.stem)); return true; };
    const first = generateQuestions(n.title, mats[i], need * 3, { seed: Date.now() % 991 + i * 13, types, subject: contract.subject, difficulty: appliedDifficulty, source: mats[i] ? "Nexora a partir de fontes registradas" : undefined });
    let qs = first.filter((q) => sameSubject(`${n.title} ${q.stem}`, subj)).filter(fresh).slice(0, need);
    if (qs.length < need) qs = qs.concat(generateQuestions(n.title, mats[i], (need - qs.length) * 3, { seed: Date.now() % 977 + i * 31 + 7, types, subject: contract.subject, difficulty: appliedDifficulty, source: mats[i] ? "Nexora a partir de fontes registradas" : undefined }).filter((q) => sameSubject(`${n.title} ${q.stem}`, subj)).filter(fresh)).slice(0, need);
    if (!qs.length && !bank.length) qs = first.filter(fresh).slice(0, need); // gerado a partir do próprio assunto; nunca deixa a aula sem fixação
    for (const q of qs) {
      const { data: row } = await db.from("edu_questions").insert({ user_id: userId, journey_id: j.id, node_id: n.id, topic: n.title, subtopic: contract.subtopic, subject: contract.subject, skill: q.type === "essay" ? "argumentação" : "compreensão e aplicação", difficulty: q.difficulty, question_type: q.type, learning_objective: contract.objective, stem: q.stem, options: q.options, validation_status: "approved", validation_report: { ok: true }, pedagogical_metadata: { ...contract, appliedDifficulty }, source: q.source ?? null, tags: [kind, contract.subjectKey] }).select("id").single();
      await db.from("edu_question_keys").insert({ question_id: row.id, correct_answer: q.correct, explanation: q.explanation, hint: q.hint, criteria: q.criteria });
      qids.push(row.id);
    }
  }
  if (!qids.length) throw new Error("Não encontrei fontes suficientes para criar questões válidas sobre esses assuntos agora.");
  const { data: a, error: assessmentError } = await db.from("edu_assessments").insert({ journey_id: j.id, user_id: userId, kind, title, node_id: nodes.length === 1 ? nodes[0].id : null, question_ids: qids, blueprint, simulation_slot: kind === "simulation" ? Number(blueprint.simulationSlot ?? 0) || null : null, status: "READY" }).select("id").single();
  if (assessmentError) {
    if (kind === "simulation" && assessmentError.code === "23505") {
      const { data: existing } = await db.from("edu_assessments").select("id").eq("journey_id", j.id).eq("kind", "simulation").eq("simulation_slot", blueprint.simulationSlot).single();
      if (existing) return existing.id as string;
    }
    throw assessmentError;
  }
  await emit(db, userId, j.id, "assessment.created", "assessment", { kind, questions: qids.length }, "info", Date.now() - t0);
  return a.id as string;
}

export async function startAttempt(userId: string, assessmentId: string) {
  const db = await admin();
  const { data: a } = await db.from("edu_assessments").select("*").eq("id", assessmentId).eq("user_id", userId).maybeSingle();
  if (!a) throw new Error("Avaliação não encontrada.");
  const { data: open } = await db.from("edu_attempts").select("id").eq("assessment_id", assessmentId).in("status", ["STARTED", "IN_PROGRESS"]).maybeSingle();
  if (open) return { attemptId: open.id as string };
  const { data: last } = await db.from("edu_attempts").select("number").eq("assessment_id", assessmentId).order("number", { ascending: false }).limit(1);
  const { data: at } = await db.from("edu_attempts").insert({ assessment_id: assessmentId, user_id: userId, number: (last?.[0]?.number ?? 0) + 1, status: "IN_PROGRESS" }).select("id").single();
  await db.from("edu_questions").update({ used: true }).in("id", a.question_ids);
  await db.from("edu_assessments").update({ status: "STARTED" }).eq("id", assessmentId);
  await emit(db, userId, a.journey_id, "assessment.started", "assessment", { assessmentId, attemptId: at.id });
  return { attemptId: at.id as string };
}

/** Registra resposta. Em prática (lições) devolve feedback + pista, sem entregar o gabarito antes de 2 tentativas. */
export async function answerQuestion(userId: string, attemptId: string, questionId: string, answer: string, practice: boolean) {
  const db = await admin();
  const { data: at } = await db.from("edu_attempts").select("id,status,assessment_id").eq("id", attemptId).eq("user_id", userId).maybeSingle();
  if (!at) throw new Error("Tentativa não encontrada.");
  if (!["STARTED", "IN_PROGRESS"].includes(at.status)) throw new Error("Esta tentativa está bloqueada. Respostas não podem ser alteradas.");
  const { data: prev } = await db.from("edu_answers").select("tries").eq("attempt_id", attemptId).eq("question_id", questionId).maybeSingle();
  const tries = (prev?.tries ?? 0) + 1;
  const { error } = await db.from("edu_answers").upsert({ attempt_id: attemptId, question_id: questionId, user_id: userId, answer, tries }, { onConflict: "attempt_id,question_id" });
  if (error) throw new Error(error.message);
  if (!practice) return { saved: true };
  const [{ data: q }, { data: k }] = await Promise.all([
    db.from("edu_questions").select("question_type,journey_id").eq("id", questionId).single(),
    db.from("edu_question_keys").select("*").eq("question_id", questionId).single(),
  ]);
  const g = gradeAnswer({ type: q.question_type, correct: k.correct_answer, criteria: k.criteria ?? [], explanation: k.explanation }, answer);
  await emit(db, userId, q.journey_id, g.correct ? "question.answered" : "question.failed", "teacher", { questionId, tries });
  if (g.correct) return { correct: true, feedback: `Isso mesmo! ${k.explanation ?? ""}`.trim(), canRetry: false };
  if (tries < 2) return { correct: false, feedback: "Ainda não. Tente de novo.", hint: k.hint, canRetry: true };
  return { correct: false, feedback: `Resposta esperada: ${k.correct_answer}. ${k.explanation ?? ""}`.trim(), canRetry: false };
}

/* ───────── Envio → LOCK → correção → memória → adaptação → plano ───────── */
export async function submitAttempt(userId: string, attemptId: string) {
  const db = await admin();
  const { data: at } = await db.from("edu_attempts").select("*").eq("id", attemptId).eq("user_id", userId).maybeSingle();
  if (!at) throw new Error("Tentativa não encontrada.");
  if (!["STARTED", "IN_PROGRESS"].includes(at.status)) return { already: true, percent: at.percent };
  const { data: a } = await db.from("edu_assessments").select("*").eq("id", at.assessment_id).single();
  const j = await ownJourney(db, userId, a.journey_id);
  const now = () => new Date().toISOString();
  await db.from("edu_attempts").update({ status: "SUBMITTED", submitted_at: now() }).eq("id", attemptId);
  await emit(db, userId, j.id, "assessment.submitted", "assessment", { attemptId });
  await db.from("edu_attempts").update({ status: "LOCKED", locked_at: now() }).eq("id", attemptId);
  await emit(db, userId, j.id, "assessment.locked", "assessment", { attemptId });
  await db.from("edu_attempts").update({ status: "EVALUATING" }).eq("id", attemptId);

  const t0 = Date.now();
  const [{ data: qs }, { data: keys }, { data: ans }] = await Promise.all([
    db.from("edu_questions").select("id,node_id,question_type,topic,subject,pedagogical_metadata").in("id", a.question_ids),
    db.from("edu_question_keys").select("*").in("question_id", a.question_ids),
    db.from("edu_answers").select("*").eq("attempt_id", attemptId),
  ]);
  const byNode = new Map<string, boolean[]>();
  let score = 0, correct = 0, wrong = 0, blank = 0, partial = 0;
  const perTopic: Record<string, { ok: number; total: number }> = {};
  for (const q of qs ?? []) {
    const k = (keys ?? []).find((x: { question_id: string }) => x.question_id === q.id);
    const an = (ans ?? []).find((x: { question_id: string }) => x.question_id === q.id);
    const g = gradeSmart({ type: q.question_type, correct: k?.correct_answer ?? "", criteria: k?.criteria ?? [], explanation: k?.explanation, subject: q.subject }, an?.answer);
    score += g.points;
    if (!an?.answer) blank++; else if (g.correct) correct++; else if (g.verdict === "parcial") partial++; else wrong++;
    if (an) await db.from("edu_answers").update({ is_correct: g.correct, points: g.points, feedback: g.feedback + (k?.explanation && !g.correct ? ` Explicação: ${k.explanation}` : ""), verdict: g.verdict, score4: g.score4, confidence: g.confidence, needs_review: g.needsReview, criteria_scores: g.criteria, error_type: g.errorType, error_evidence: { ...g.errorEvidence, intervention: g.errorType ? interventionFor(g.errorType, q.subject, q.topic) : null }, graded_at: new Date().toISOString() }).eq("id", an.id);
    else await emit(db, userId, j.id, "question.unanswered", "evaluation", { questionId: q.id });
    if (q.node_id) byNode.set(q.node_id, [...(byNode.get(q.node_id) ?? []), g.correct]);
    perTopic[q.topic] = { ok: (perTopic[q.topic]?.ok ?? 0) + (g.correct ? 1 : 0), total: (perTopic[q.topic]?.total ?? 0) + 1 };
  }
  const max = (qs ?? []).length;
  const percent = pct(score, max);
  const strengths = Object.entries(perTopic).filter(([, v]) => v.ok / v.total >= 0.7).map(([k]) => k);
  const weaknesses = Object.entries(perTopic).filter(([, v]) => v.ok / v.total < 0.5).map(([k]) => k);
  await db.from("edu_attempts").update({ status: "EVALUATED", evaluated_at: now(), score, max_score: max, percent, result: { correct, wrong, blank, partial, strengths, weaknesses } }).eq("id", attemptId);
  await db.from("edu_assessments").update({ status: "EVALUATED" }).eq("id", a.id);
  await emit(db, userId, j.id, "assessment.evaluated", "evaluation", { attemptId, percent }, "info", Date.now() - t0);

  // Learning Memory
  for (const [nodeId, results] of byNode) {
    const { data: m } = await db.from("edu_mastery").select("*").eq("journey_id", j.id).eq("node_id", nodeId).maybeSingle();
    if (!m) continue;
    const up = updateMastery(m, results);
    await db.from("edu_mastery").update(up).eq("id", m.id);
    await emit(db, userId, j.id, "skill.updated", "memory", { nodeId, mastery: up.mastery, estimatedLevel: up.estimated_level, nextIntervention: up.next_intervention });
    if (up.error_streak >= 2) await emit(db, userId, j.id, "plan.recalculation.required", "adaptive", { nodeId, reason: "erro recorrente" });
  }
  if (a.kind === "simulation") await emit(db, userId, j.id, "simulation.completed", "simulation", { percent });

  if (a.kind === "diagnostic") {
    await setState(db, j, "SUBMITTED", false); await setState(db, j, "LOCKED"); await setState(db, j, "EVALUATING"); await setState(db, j, "EVALUATED");
    await db.from("edu_journeys").update({ profile: { diagnostic_percent: percent, strengths, weaknesses, created_at: now() } }).eq("id", j.id);
    await emit(db, userId, j.id, "diagnosis.completed", "orchestrator", { percent });
    await setState(db, j, "PROFILE_CREATED", false);
    await recalcPlan(db, userId, j, "diagnóstico concluído");
  } else {
    await setState(db, j, "MASTERY_UPDATED", false);
    await recalcPlan(db, userId, j, `resultado ${percent}% em ${a.title}`);
  }
  try { const { afterEvaluation } = await import("./aulas.server"); await afterEvaluation(userId, j.id, attemptId, a.kind, percent); } catch (e) { await emit(db, userId, j.id, "adaptive.failed", "adaptive", { error: (e as Error).message }, "error"); }
  return { percent, score, max, correct, wrong, blank, partial, strengths, weaknesses };
}

async function nodeStates(db: DB, journeyId: string) {
  const [{ data: nodes }, { data: ms }, { data: lessons }] = await Promise.all([
    db.from("edu_curriculum_nodes").select("id,title,parent_id,kind").eq("journey_id", journeyId).eq("kind", "topic").order("position"),
    db.from("edu_mastery").select("*").eq("journey_id", journeyId),
    db.from("edu_lessons").select("node_id,status").eq("journey_id", journeyId),
  ]);
  const states: NodeState[] = (nodes ?? []).map((n: { id: string; title: string }) => {
    const m = (ms ?? []).find((x: { node_id: string }) => x.node_id === n.id) ?? {};
    return { node_id: n.id, title: n.title, mastery: Number(m.mastery ?? 0), attempts: m.attempts ?? 0, error_streak: m.error_streak ?? 0, next_review_at: m.next_review_at ?? null, self_difficulty: m.self_difficulty ?? null };
  });
  const done = new Set<string>((lessons ?? []).filter((l: { status: string }) => l.status === "COMPLETED").map((l: { node_id: string }) => l.node_id));
  return { states, done };
}

/** Planner: recalcula o plano a partir do estado real. */
async function recalcPlan(db: DB, userId: string, j: any, reason: string) {
  const { states, done } = await nodeStates(db, j.id);
  const items = buildPlan(states, { examDate: j.exam_date, minutesPerDay: j.minutes_per_day, lessonsDone: done });
  const { data: v } = await db.from("edu_plan_items").select("plan_version").eq("journey_id", j.id).order("plan_version", { ascending: false }).limit(1);
  const version = (v?.[0]?.plan_version ?? 0) + 1;
  await db.from("edu_plan_items").delete().eq("journey_id", j.id).eq("status", "pending");
  if (items.length) await db.from("edu_plan_items").insert(items.map((i) => ({ ...i, journey_id: j.id, user_id: userId, plan_version: version })));
  const next = decideNext(states, new Date(), done);
  await db.from("edu_journeys").update({ next_action: { ...next, plan_version: version, reason_plan: reason } }).eq("id", j.id);
  await setState(db, j, j.state === "PROFILE_CREATED" || j.state === "MASTERY_UPDATED" ? "PLAN_READY" : (j.state as JourneyState), false);
  await setState(db, j, "NEXT_ACTION_SELECTED", false);
  await emit(db, userId, j.id, "plan.recalculated", "planner", { version, items: items.length, reason, next: next.action });
  return next;
}

/* ───────── Teacher Brain: aula interativa ───────── */
/** Monta o conteúdo completo da aula (texto, vídeos, perguntas finais sem repetição). */
async function buildLessonContent(db: DB, userId: string, j: any, node: { id: string; title: string }, parentTitle: string | null, strat: string) {
  let material = await timed(db, userId, j.id, "research", "lesson_material", () => materialFor(db, userId, j.id, node, j.goal));
  const hints = (await bankQuestionsFor(db, j.id, parentTitle ?? node.title, node.title, 6).catch(() => []))
    .filter((b: any) => { const tw = bnrm(node.title).split(/\W+/).filter((w) => w.length > 3).map((w) => w.slice(0, Math.max(3, w.length - 2))); const hay = bnrm(`${b.topic} ${b.stem}`); return tw.some((w) => hay.includes(w)); })
    .map((b: any) => ({ stem: b.stem, explanation: b.explanation, origin: b.origin === "real" ? (b.stem.match(/^\[([^\]]+)\]/)?.[1] ?? "") : "Adaptada" }));
  let sections = composeLesson(node.title, material, strat, parentTitle, hints);
  if (!validateLesson(sections).ok) {
    // amplia a pesquisa antes de mostrar (nunca aula rasa)
    for (const ctx of [parentTitle ?? "", j.goal ?? "", "conceito"]) {
      const r = await researchTopic(`${node.title} ${ctx}`.trim()).catch(() => null);
      if (r?.material && !material.includes(r.material.slice(0, 200))) material = `${material}\n${r.material}`;
      sections = composeLesson(node.title, material, strat, parentTitle, hints);
      if (validateLesson(sections).ok) break;
    }
    if (material) await db.from("edu_sources").update({ excerpt: material.slice(0, 20000) }).eq("node_id", node.id).eq("kind", "material");
  }
  if (!sections.length) throw new Error(`Não encontrei fontes confiáveis suficientes para ensinar "${node.title}" agora.`);
  const nChecks = sections.filter((s) => s.kind === "check").length;
  const aId = await createAssessment(db, userId, j, "practice", `Verificação: ${node.title}`, [node], nChecks, ["multiple_choice", "true_false", "multiple_choice"]);
  const { attemptId } = await startAttempt(userId, aId);
  const { data: a } = await db.from("edu_assessments").select("question_ids").eq("id", aId).single();
  let qi = 0;
  for (const s of sections) if (s.kind === "check") s.question_id = a.question_ids[qi++];
  const items = sections.filter((s) => s.kind !== "check" || s.question_id);
  // Vídeos da aula: garantir dois
  try {
    const { count } = await db.from("edu_videos").select("id", { count: "exact", head: true }).eq("node_id", node.id);
    if ((count ?? 0) < 2) {
      const { findVideos } = await import("@/lib/assistant/videos.server");
      const vids = await findVideos(`${node.title} ${parentTitle ?? ""} ${j.category === "concurso" ? "concurso" : "aula"}`.trim(), 3);
      if (vids.length) await db.from("edu_videos").insert(vids.slice(0, 2 - (count ?? 0)).map((v, index) => ({ journey_id: j.id, user_id: userId, node_id: node.id, title: v.title, url: v.url, channel: v.channel ?? null, editorial_role: (count ?? 0) + index === 0 ? "explicacao" : "aprofundamento", sort_order: (count ?? 0) + index })));
    }
  } catch { /* vídeos opcionais */ }
  return { items, attemptId, assessmentId: aId, version: LESSON_VERSION };
}

/** Jornadas antigas paradas no diagnóstico avançam direto para o plano (diagnóstico inicial removido). */
async function ensurePlanReady(db: DB, userId: string, j: any) {
  if (j.state === "CURRICULUM_READY" || j.state === "DIAGNOSIS_PENDING" || j.state === "DIAGNOSIS_RUNNING") {
    await setState(db, j, "PROFILE_CREATED", false);
    await recalcPlan(db, userId, j, "início direto do plano");
  }
}

export async function openLesson(userId: string, journeyId: string, nodeId?: string, strategy?: string) {
  const db = await admin();
  const j = await ownJourney(db, userId, journeyId);
  if (["NEW", "GOAL_IDENTIFIED"].includes(j.state)) throw new Error("Seu plano ainda está sendo montado.");
  await ensurePlanReady(db, userId, j);
  const na = j.next_action ?? {};
  const target = nodeId ?? na.node_id;
  if (!target) throw new Error("Nenhuma aula pendente no plano.");
  const { data: node } = await db.from("edu_curriculum_nodes").select("id,title,objective,parent_id").eq("id", target).eq("journey_id", journeyId).single();
  const { data: parent } = node.parent_id ? await db.from("edu_curriculum_nodes").select("title").eq("id", node.parent_id).maybeSingle() : { data: null };
  const { data: open } = await db.from("edu_lessons").select("*").eq("node_id", target).neq("status", "COMPLETED").maybeSingle();
  if (open) {
    if (open.status === "LESSON_READY") await db.from("edu_lessons").update({ status: "LESSON_IN_PROGRESS" }).eq("id", open.id);
    return { lessonId: open.id as string };
  }
  const strat = strategy ?? na.strategy ?? "padrao";
  const content = await buildLessonContent(db, userId, j, node, parent?.title ?? null, strat);
  const { data: lesson } = await db.from("edu_lessons").insert({ journey_id: j.id, user_id: userId, node_id: node.id, sections: content, status: "LESSON_IN_PROGRESS", strategy: strat }).select("id").single();
  await setState(db, j, "LESSON_READY", false);
  await setState(db, j, "LESSON_IN_PROGRESS");
  await emit(db, userId, j.id, "lesson.started", "teacher", { nodeId: node.id, strategy: strat });
  return { lessonId: lesson.id as string };
}

/** Aulas antigas (v1) não concluídas são recompostas no novo formato ao abrir. */
async function upgradeLesson(db: DB, userId: string, l: any) {
  if (l.status === "COMPLETED" || Number(l.sections?.version ?? 1) >= LESSON_VERSION) return l;
  const j = await ownJourney(db, userId, l.journey_id);
  const { data: node } = await db.from("edu_curriculum_nodes").select("id,title,parent_id").eq("id", l.node_id).single();
  const { data: parent } = node?.parent_id ? await db.from("edu_curriculum_nodes").select("title").eq("id", node.parent_id).maybeSingle() : { data: null };
  const content = await buildLessonContent(db, userId, j, node, parent?.title ?? null, l.strategy ?? "padrao");
  const { data } = await db.from("edu_lessons").update({ sections: content, step: 0 }).eq("id", l.id).select("*").single();
  return data ?? l;
}

/** Pré-prepara as próximas aulas do curso em segundo plano. */
export async function prepareNextLessons(userId: string, journeyId: string, n = 2) {
  const db = await admin();
  const { data: plan } = await db.from("edu_plan_items").select("node_id,kind,status").eq("journey_id", journeyId).eq("kind", "lesson").neq("status", "done").order("day").limit(8);
  const j = await ownJourney(db, userId, journeyId);
  const { data: have } = await db.from("edu_lessons").select("node_id").eq("journey_id", journeyId);
  const got = new Set((have ?? []).map((x: any) => x.node_id));
  const todo = (plan ?? []).filter((p: any) => p.node_id && !got.has(p.node_id)).slice(0, n);
  for (const p of todo) {
    try {
      const { data: node } = await db.from("edu_curriculum_nodes").select("id,title,parent_id").eq("id", p.node_id).single();
      const { data: parent } = node?.parent_id ? await db.from("edu_curriculum_nodes").select("title").eq("id", node.parent_id).maybeSingle() : { data: null };
      const content = await buildLessonContent(db, userId, j, node, parent?.title ?? null, "padrao");
      await db.from("edu_lessons").insert({ journey_id: journeyId, user_id: userId, node_id: node.id, sections: content, status: "LESSON_READY", strategy: "padrao" });
    } catch { /* segue */ }
  }
  return { prepared: todo.length };
}

export async function completeLesson(userId: string, lessonId: string, minutes: number) {
  const db = await admin();
  const { data: l } = await db.from("edu_lessons").select("*").eq("id", lessonId).eq("user_id", userId).single();
  if (l.status === "COMPLETED") return { already: true };
  const r = await submitAttempt(userId, l.sections.attemptId);
  await db.from("edu_lessons").update({ status: "COMPLETED", completed_at: new Date().toISOString(), step: (l.sections.items ?? []).length }).eq("id", lessonId);
  const j = await ownJourney(db, userId, l.journey_id);
  await db.from("edu_journeys").update({ study_minutes: (j.study_minutes ?? 0) + Math.max(1, Math.min(240, minutes)) }).eq("id", j.id);
  await db.from("edu_plan_items").update({ status: "done", state: "completed", completed_at: new Date().toISOString() }).eq("journey_id", j.id).eq("node_id", l.node_id).eq("kind", "lesson");
  // Conteúdo estudado entra na revisão espaçada (idempotente por assunto pendente).
  const { data: pend } = await db.from("edu_reviews").select("id").eq("journey_id", j.id).eq("node_id", l.node_id).eq("status", "pending").maybeSingle();
  if (!pend) { const due = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10); const { data: nd } = await db.from("edu_curriculum_nodes").select("title").eq("id", l.node_id).maybeSingle(); await db.from("edu_reviews").insert({ user_id: userId, journey_id: j.id, node_id: l.node_id, title: `Revisão: ${nd?.title ?? "conteúdo estudado"}`, reason: "Primeira revisão após a aula.", due_date: due }); }
  await emit(db, userId, j.id, "lesson.completed", "teacher", { lessonId });
  await recalcPlan(db, userId, { ...j, state: "MASTERY_UPDATED" }, "aula concluída");
  return r;
}

/* ───────── Exercício / revisão / simulado ───────── */
export async function createActivity(userId: string, journeyId: string, kind: "exercise" | "review" | "simulation" | "work", nodeId?: string) {
  const db = await admin();
  const j = await ownJourney(db, userId, journeyId);
  if (["NEW", "GOAL_IDENTIFIED"].includes(j.state)) throw new Error("Seu plano ainda está sendo montado.");
  await ensurePlanReady(db, userId, j);
  let aId: string;
  if (kind === "simulation") {
    const startDate = j.start_date ?? String(j.created_at).slice(0, 10);
    const { data: existingSimulations } = await db.from("edu_assessments").select("id,simulation_slot").eq("journey_id", journeyId).eq("kind", "simulation");
    const existingIds = (existingSimulations ?? []).map((row: any) => row.id);
    if (existingIds.length) {
      const { data: openAttempt } = await db.from("edu_attempts").select("id,assessment_id").eq("user_id", userId).in("assessment_id", existingIds).in("status", ["STARTED", "IN_PROGRESS"]).order("started_at", { ascending: false }).limit(1).maybeSingle();
      if (openAttempt) return { assessmentId: openAttempt.assessment_id as string, attemptId: openAttempt.id as string };
    }
    const access = simulationAccess(startDate, new Date(), (existingSimulations ?? []).map((row: any) => Number(row.simulation_slot)).filter(Boolean), j.duration_days);
    if (!access.nextSlot) {
      if (access.used >= access.total) throw new Error(`Os ${access.total} simulados deste curso já foram utilizados.`);
      throw new Error(access.nextUnlockDay ? `O próximo simulado será liberado no dia ${access.nextUnlockDay} do curso.` : "Nenhum novo simulado está disponível agora.");
    }
    const { data: nodes } = await db.from("edu_curriculum_nodes").select("id,title,kind,parent_id,weight").eq("journey_id", journeyId).order("position");
    const subs = (nodes ?? []).filter((n: any) => n.kind === "subject").map((s: any) => ({ id: s.id, title: s.title, weight: Number(s.weight), topics: (nodes ?? []).filter((t: any) => t.parent_id === s.id) }));
    const bp = simulationBlueprint(subs.filter((s: any) => s.topics.length), SIMULATION_QUESTIONS);
    const slots = simulationSlots(bp);
    aId = await createAssessment(db, userId, j, "simulation", `Simulado ${access.nextSlot} de ${access.total}`, slots.map((x) => x.node), slots.map((x) => x.count), ["multiple_choice", "true_false"], { simulationSlot: access.nextSlot, courseDay: access.courseDay, distribution: bp.map((b) => ({ subject: b.subject, questions: b.questions })) });
  } else {
    const target = nodeId ?? j.next_action?.node_id;
    if (!target) throw new Error("Escolha um assunto.");
    const { data: node } = await db.from("edu_curriculum_nodes").select("id,title").eq("id", target).single();
    aId = kind === "work"
      ? await createAssessment(db, userId, j, "work", `Trabalho: ${node.title}`, [node], 1, ["essay"])
      : await createAssessment(db, userId, j, kind, `${kind === "review" ? "Revisão" : "Exercícios"}: ${node.title}`, [node], kind === "review" ? 4 : 6);
    if (kind === "review") await emit(db, userId, j.id, "review.session", "review", { nodeId: node.id });
  }
  const { attemptId } = await startAttempt(userId, aId);
  await setState(db, j, "ASSESSMENT_PENDING", false);
  await setState(db, j, "ASSESSMENT_IN_PROGRESS");
  return { assessmentId: aId, attemptId };
}

/** "Continue meus estudos": retoma exatamente de onde parou. */
export async function resumeState(userId: string) {
  const db = await admin();
  const { data: j } = await db.from("edu_journeys").select("*").eq("user_id", userId).neq("state", "COMPLETED").order("updated_at", { ascending: false }).limit(1).maybeSingle();
  if (!j) return null;
  const { data: openAt } = await db.from("edu_attempts").select("id, assessment_id, edu_assessments!inner(title,kind,journey_id)").eq("user_id", userId).in("status", ["IN_PROGRESS", "STARTED"]).eq("edu_assessments.journey_id", j.id).limit(1);
  const { data: lesson } = await db.from("edu_lessons").select("id,node_id").eq("journey_id", j.id).eq("status", "LESSON_IN_PROGRESS").limit(1);
  const { states } = await nodeStates(db, j.id);
  const due = states.filter((s) => s.next_review_at && new Date(s.next_review_at) <= new Date()).length;
  return { journey: j, openAttempt: openAt?.[0] ?? null, openLesson: lesson?.[0] ?? null, dueReviews: due, weakest: [...states].filter((s) => s.attempts).sort((a, b) => a.mastery - b.mastery).slice(0, 3) };
}

export async function dashboard(userId: string, journeyId: string) {
  const db = await admin();
  const j = await ownJourney(db, userId, journeyId);
  const [nodes, mastery, plan, assessments, attempts, lessons, videos, sources, events, documents] = await Promise.all([
    db.from("edu_curriculum_nodes").select("id,title,kind,parent_id,objective,position").eq("journey_id", journeyId).order("position"),
    db.from("edu_mastery").select("node_id,mastery,attempts,correct,self_difficulty,next_review_at,error_streak").eq("journey_id", journeyId),
    db.from("edu_plan_items").select("*").eq("journey_id", journeyId).order("day").limit(1000),
    db.from("edu_assessments").select("id,kind,title,status,created_at,question_ids,blueprint,simulation_slot,node_id").eq("journey_id", journeyId).order("created_at", { ascending: false }),
    db.from("edu_attempts").select("id,assessment_id,number,status,score,max_score,percent,result,started_at,evaluated_at").eq("user_id", userId).order("started_at", { ascending: false }).limit(100),
    db.from("edu_lessons").select("id,node_id,status,strategy,progress_pct,active_seconds,created_at,completed_at").eq("journey_id", journeyId).order("created_at", { ascending: false }),
    db.from("edu_videos").select("node_id,title,url,channel").eq("journey_id", journeyId).limit(30),
    db.from("edu_sources").select("title,url,kind,conflict,retrieved_at").eq("journey_id", journeyId).neq("kind", "material").limit(30),
    db.from("edu_events").select("type,module,level,latency_ms,created_at").eq("journey_id", journeyId).order("created_at", { ascending: false }).limit(40),
    db.from("nexora_documents").select("id,title,kind,request,status,created_at").eq("user_id", userId).neq("status", "FAILED").order("created_at", { ascending: false }).limit(1000),
  ]);
  const aIds = new Set((assessments.data ?? []).map((a: { id: string }) => a.id));
  const titles = (nodes.data ?? []).map((n: any) => String(n.title ?? "").toLowerCase()).filter((t: string) => t.length > 3);
  const courseDocuments = (documents.data ?? []).filter((d: any) => titles.some((t: string) => `${d.title ?? ""} ${d.request ?? ""}`.toLowerCase().includes(t)));
  const simulations = (assessments.data ?? []).filter((a: any) => a.kind === "simulation");
  const simulation = simulationAccess(j.start_date ?? String(j.created_at).slice(0, 10), new Date(), simulations.map((a: any) => Number(a.simulation_slot)).filter(Boolean), j.duration_days);
  return { journey: j, nodes: nodes.data ?? [], mastery: mastery.data ?? [], plan: plan.data ?? [], assessments: assessments.data ?? [], attempts: (attempts.data ?? []).filter((a: { assessment_id: string }) => aIds.has(a.assessment_id)), lessons: lessons.data ?? [], videos: videos.data ?? [], sources: sources.data ?? [], events: events.data ?? [], documents: courseDocuments, simulation };
}

export async function setDomainConfidence(userId: string, journeyId: string, nodeId: string, confidence: "strong" | "learning" | "difficulty") {
  const db = await admin();
  const j = await ownJourney(db, userId, journeyId);
  const { data: node } = await db.from("edu_curriculum_nodes").select("id,title").eq("id", nodeId).eq("journey_id", journeyId).maybeSingle();
  if (!node) throw new Error("Assunto não encontrado neste curso.");
  const selfDifficulty = confidence === "strong" ? 1 : confidence === "learning" ? 2 : 3;
  const patch: Record<string, unknown> = { self_difficulty: selfDifficulty };
  if (confidence === "difficulty") patch.next_review_at = new Date().toISOString();
  await db.from("edu_mastery").update(patch).eq("journey_id", journeyId).eq("node_id", nodeId).eq("user_id", userId);
  await emit(db, userId, journeyId, "domain.self_assessed", "memory", { nodeId, confidence });
  const next = PLAN_STATES.has(j.state) ? await recalcPlan(db, userId, j, `autoavaliação atualizada em ${node.title}`) : null;
  return { ok: true, next };
}

export async function attemptView(userId: string, attemptId: string) {
  const db = await admin();
  const { data: at } = await db.from("edu_attempts").select("*").eq("id", attemptId).eq("user_id", userId).single();
  const { data: a } = await db.from("edu_assessments").select("*").eq("id", at.assessment_id).single();
  const { data: qs } = await db.from("edu_questions").select("id,stem,options,question_type,topic,difficulty").in("id", a.question_ids);
  const { data: ans } = await db.from("edu_answers").select("question_id,answer,is_correct,points,feedback,tries,verdict,score4,confidence,needs_review,criteria_scores").eq("attempt_id", attemptId);
  const evaluated = at.status === "EVALUATED";
  // gabarito só aparece depois de avaliada
  const keys = evaluated ? (await db.from("edu_question_keys").select("question_id,correct_answer,explanation").in("question_id", a.question_ids)).data ?? [] : [];
  const order = new Map(a.question_ids.map((id: string, i: number) => [id, i]));
  return { attempt: at, assessment: { id: a.id, title: a.title, kind: a.kind, journey_id: a.journey_id }, questions: (qs ?? []).sort((x: any, y: any) => (order.get(x.id) as number) - (order.get(y.id) as number)), answers: ans ?? [], keys };
}

export async function lessonView(userId: string, lessonId: string) {
  const db = await admin();
  const { data: raw } = await db.from("edu_lessons").select("*").eq("id", lessonId).eq("user_id", userId).single();
  const l = await upgradeLesson(db, userId, raw);
  const { data: node } = await db.from("edu_curriculum_nodes").select("title,objective,parent_id").eq("id", l.node_id).single();
  const { data: parent } = node?.parent_id ? await db.from("edu_curriculum_nodes").select("title").eq("id", node.parent_id).maybeSingle() : { data: null };
  const ids = (l.sections.items ?? []).map((s: { question_id?: string }) => s.question_id).filter(Boolean);
  const { data: qs } = ids.length ? await db.from("edu_questions").select("id,stem,options,question_type").in("id", ids) : { data: [] };
  const { data: vids } = await db.from("edu_videos").select("id,title,url,channel,editorial_role,sort_order").eq("node_id", l.node_id).order("sort_order").limit(2);
  const { data: src } = await db.from("edu_sources").select("title,url").eq("node_id", l.node_id).neq("kind", "material").limit(4);
  return { lesson: l, node: { ...node, discipline: parent?.title ?? "" }, questions: qs ?? [], videos: vids ?? [], sources: src ?? [] };
}

/* ───────── Intent Engine hooks: perfil → jornada, dificuldade → prioridade ───────── */
const nrm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const PLAN_STATES = new Set(["PROFILE_CREATED", "PLAN_READY", "NEXT_ACTION_SELECTED", "LESSON_READY", "LESSON_IN_PROGRESS", "ASSESSMENT_PENDING", "ASSESSMENT_IN_PROGRESS", "MASTERY_UPDATED", "EVALUATED"]);

export async function applyLearnerProfile(userId: string, journeyId: string, p: { minutesPerDay?: number | null; examDate?: string | null; profile?: Record<string, unknown> }) {
  const db = await admin();
  const j = await ownJourney(db, userId, journeyId);
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (p.minutesPerDay) patch.minutes_per_day = p.minutesPerDay;
  if (p.examDate) patch.exam_date = p.examDate;
  if (p.profile) patch.profile = { ...(j.profile ?? {}), learner: p.profile };
  await db.from("edu_journeys").update(patch).eq("id", journeyId);
  Object.assign(j, patch);
  await emit(db, userId, journeyId, "profile.applied", "intent", { fields: Object.keys(patch) });
  if (PLAN_STATES.has(j.state)) return recalcPlan(db, userId, j, "perfil do aluno atualizado");
  return null;
}

export async function topicNodes(userId: string, journeyId: string, text: string) {
  const db = await admin();
  const { data: nodes } = await db.from("edu_curriculum_nodes").select("id,title,kind,parent_id").eq("journey_id", journeyId).eq("user_id", userId);
  const q = nrm(text);
  const all = (nodes ?? []) as { id: string; title: string; kind: string; parent_id: string | null }[];
  const alias = (t: string) => nrm(t).replace("lingua portuguesa", "portugues");
  const direct = all.filter((n) => n.kind === "topic" && (alias(n.title).includes(q) || q.includes(alias(n.title))));
  if (direct.length) return direct;
  const subj = all.filter((n) => n.kind === "subject" && (alias(n.title).includes(q) || q.includes(alias(n.title))));
  return all.filter((n) => n.kind === "topic" && subj.some((s) => s.id === n.parent_id));
}

/** Dificuldade relatada: prioriza os tópicos, agenda revisão e recalcula o plano. Não altera domínio objetivo. */
export async function markDifficulty(userId: string, journeyId: string, subject: string, part?: string) {
  const db = await admin();
  const j = await ownJourney(db, userId, journeyId);
  let nodes = await topicNodes(userId, journeyId, part ?? subject);
  if (!nodes.length && part) nodes = await topicNodes(userId, journeyId, subject);
  if (!nodes.length) return { affected: 0, next: null };
  const ids = nodes.map((n) => n.id);
  await db.from("edu_mastery").update({ self_difficulty: 3, next_review_at: new Date().toISOString() }).eq("journey_id", journeyId).in("node_id", ids);
  await emit(db, userId, journeyId, "learning_gap.reported", "memory", { subject, part: part ?? null, nodes: ids.length });
  const next = PLAN_STATES.has(j.state) ? await recalcPlan(db, userId, j, `dificuldade relatada em ${part ?? subject}`) : null;
  return { affected: ids.length, next, titles: nodes.map((n) => n.title) };
}
