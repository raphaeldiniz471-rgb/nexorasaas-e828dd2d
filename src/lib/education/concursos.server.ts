/** Nexora Concursos — operações de servidor. Gabarito e escrita de respostas só aqui. */
import { forgeVariants, rankDocs, splitItem, type KnowledgeDoc, type SourceItem } from "./concursos";
import { aggregate, achievementsFor, buildStudyPlan, effectiveOrigin, errorTopics, levelFromXp, nextStreak, parseEdital, xpForLevel, type AnswerRow } from "./concursos";

type DB = any;
async function admin(): Promise<DB> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
const today = () => new Date().toISOString().slice(0, 10);

async function catalog(db: DB) {
  const [cats, courses, subjects, counts] = await Promise.all([
    db.from("edu_catalog_categories").select("id,slug,name,position").order("position"),
    db.from("edu_catalog_courses").select("id,category_id,slug,title,description,cargo,subjects,position").eq("active", true).order("position"),
    db.from("edu_catalog_subjects").select("slug,name,modules,legal"),
    db.from("edu_bank_questions").select("subject_slug").neq("status", "retired"),
  ]);
  const qc = new Map<string, number>();
  for (const r of counts.data ?? []) qc.set(r.subject_slug, (qc.get(r.subject_slug) ?? 0) + 1);
  const subj = new Map<string, any>((subjects.data ?? []).map((s: any) => [s.slug, s]));
  const lessonsOf = (slug: string) => (subj.get(slug)?.modules ?? []).reduce((t: number, m: any) => t + (m.lessons?.length ?? 0), 0);
  const list = (courses.data ?? []).map((c: any) => ({
    ...c,
    subjectNames: c.subjects.map((s: string) => subj.get(s)?.name ?? s),
    lessons: c.subjects.reduce((t: number, s: string) => t + lessonsOf(s), 0),
    questions: c.subjects.reduce((t: number, s: string) => t + (qc.get(s) ?? 0), 0),
  }));
  return { categories: cats.data ?? [], courses: list, subjects: subj };
}

async function answers(db: DB, userId: string): Promise<AnswerRow[]> {
  const { data } = await db.from("edu_bank_answers").select("question_id,is_correct,time_ms,created_at,course_slug,edu_bank_questions(subject_slug,topic,difficulty)").eq("user_id", userId).order("created_at", { ascending: false }).limit(5000);
  return (data ?? []).map((r: any) => ({ question_id: r.question_id, is_correct: r.is_correct, time_ms: r.time_ms, created_at: r.created_at, course_slug: r.course_slug, subject_slug: r.edu_bank_questions?.subject_slug, topic: r.edu_bank_questions?.topic, difficulty: r.edu_bank_questions?.difficulty ?? 2 }));
}

async function game(db: DB, userId: string) {
  const { data } = await db.from("edu_gamification").select("*").eq("user_id", userId).maybeSingle();
  return data ?? { user_id: userId, xp: 0, streak: 0, best_streak: 0, last_day: null, selected_course: null, plan: null, achievements: [] };
}

function recommend(stats: ReturnType<typeof aggregate>, errs: ReturnType<typeof errorTopics>, subjName: (s: string) => string) {
  if (!stats.total) return { kind: "start", text: "Comece pela primeira aula da disciplina de maior peso do seu concurso e responda as questões de fixação." };
  const due = stats.topics.filter((t) => t.reviewDue && t.level !== "forte").sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0))[0];
  if (errs[0]?.needsReviewFirst) return { kind: "review", subject: errs[0].subject, topic: errs[0].topic, text: `Revise ${errs[0].topic} (${subjName(errs[0].subject)}) antes de treinar: ${errs[0].wrong} erros em ${errs[0].total} respostas recentes.` };
  if (due) return { kind: "review", subject: due.subject, topic: due.topic, text: `Revisão pendente: ${due.topic} (${subjName(due.subject)}) está com ${due.accuracy}% de acerto.` };
  if (errs[0]) return { kind: "errors", subject: errs[0].subject, topic: errs[0].topic, text: `Treine seus erros em ${errs[0].topic}.` };
  return { kind: "simulado", text: "Seu desempenho está consistente. Faça um simulado para medir a evolução." };
}

export async function central(userId: string) {
  const db = await admin();
  const [cat, ans, g, prof] = await Promise.all([catalog(db), answers(db, userId), game(db, userId), db.from("profiles").select("full_name").eq("id", userId).maybeSingle()]);
  const stats = aggregate(ans);
  const errs = errorTopics(ans);
  const subjName = (s: string) => cat.subjects.get(s)?.name ?? s;
  const selected = cat.courses.find((c: any) => c.slug === g.selected_course) ?? null;
  const covered = selected ? selected.subjects.filter((s: string) => stats.subjects.some((x) => x.key === s && x.level === "forte")).length : 0;
  const { subjects: _s, ...rest } = cat;
  return {
    name: (prof.data?.full_name ?? "").split(" ")[0] || null,
    ...rest,
    selected, progress: selected ? Math.round((covered / Math.max(1, selected.subjects.length)) * 100) : 0,
    stats: { ...stats, subjects: stats.subjects.map((s) => ({ ...s, name: subjName(s.key) })), topics: stats.topics.map((t) => ({ ...t, subjectName: subjName(t.subject) })) },
    errors: errs.map((e) => ({ ...e, subjectName: subjName(e.subject) })),
    attention: stats.topics.filter((t) => t.level === "dificuldade" || (t.reviewDue && t.level !== "forte")).slice(0, 5).map((t) => ({ ...t, subjectName: subjName(t.subject) })),
    recommendation: recommend(stats, errs, subjName),
    game: { xp: g.xp, level: levelFromXp(g.xp), nextLevelXp: xpForLevel(levelFromXp(g.xp) + 1), streak: g.last_day && nextStreak({ streak: g.streak, last_day: g.last_day }, today()) > g.streak ? 0 : g.streak, best: g.best_streak, achievements: achievementsFor({ total: stats.total, accuracy: stats.accuracy, streak: g.streak }) },
    plan: g.plan,
  };
}

export async function course(userId: string, slug: string) {
  const db = await admin();
  const cat = await catalog(db);
  const c = cat.courses.find((x: any) => x.slug === slug);
  if (!c) throw new Error("Curso não encontrado");
  const [ans, g, journey, papers, legal] = await Promise.all([
    answers(db, userId), game(db, userId),
    db.from("edu_journeys").select("id").eq("user_id", userId).eq("catalog_course_slug", slug).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("edu_exam_papers").select("id,title,banca,concurso,ano,cargo,source_url,duration_min").eq("validated", true).ilike("cargo", `%${c.cargo.split(" ")[0]}%`),
    db.from("edu_legal_sources").select("id,slug,title,reference,url,version,checked_at,status"),
  ]);
  const stats = aggregate(ans.filter((a) => c.subjects.includes(a.subject_slug)));
  const subjects = c.subjects.map((s: string) => {
    const meta = cat.subjects.get(s);
    const perf = stats.subjects.find((x) => x.key === s);
    return { slug: s, name: meta?.name ?? s, legal: !!meta?.legal, modules: meta?.modules ?? [], performance: perf ?? null, topics: stats.topics.filter((t) => t.subject === s) };
  });
  const done = subjects.filter((s: any) => s.performance?.level === "forte").length;
  return { course: c, subjects, stats, progress: Math.round((done / Math.max(1, subjects.length)) * 100), journeyId: journey.data?.id ?? null, papers: papers.data ?? [], legalSources: legal.data ?? [], errors: errorTopics(ans.filter((a) => c.subjects.includes(a.subject_slug))), plan: g.selected_course === slug ? g.plan : null };
}

export async function selectCourse(userId: string, slug: string) {
  const db = await admin();
  await db.from("edu_gamification").upsert({ user_id: userId, selected_course: slug, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  return { ok: true };
}

const shuffle = <T,>(a: T[]) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

export async function startSession(userId: string, p: { courseSlug: string; mode: "practice" | "errors" | "review" | "simulado" | "paper"; subject?: string | null; topic?: string | null; count: number; difficulty?: number | null; paperId?: string | null }) {
  const db = await admin();
  const { data: c } = await db.from("edu_catalog_courses").select("slug,subjects").eq("slug", p.courseSlug).maybeSingle();
  if (!c) throw new Error("Curso não encontrado");
  await forge(db, p.subject ? [p.subject] : c.subjects).catch(() => null);
  let ids: string[] = [];
  let rows: any[] = [];
  const cols = "id,subject_slug,topic,difficulty,stem,options,origin,banca,concurso,ano,cargo,source_url,source_note,legal_source_id,status";
  if (p.mode === "paper") {
    const { data: paper } = await db.from("edu_exam_papers").select("id,validated").eq("id", p.paperId).maybeSingle();
    if (!paper?.validated) throw new Error("Prova anterior não validada");
    const { data } = await db.from("edu_exam_paper_questions").select("position,edu_bank_questions(" + cols + ")").eq("paper_id", p.paperId).order("position");
    rows = (data ?? []).map((r: any) => r.edu_bank_questions);
  } else {
    let q = db.from("edu_bank_questions").select(cols).eq("status", "active").in("subject_slug", p.subject ? [p.subject] : c.subjects);
    if (p.topic) q = q.eq("topic", p.topic);
    if (p.difficulty) q = q.eq("difficulty", p.difficulty);
    const { data } = await q.limit(500);
    rows = data ?? [];
    if (p.mode === "errors" || p.mode === "review") {
      const ans = await answers(db, userId);
      const focus = p.mode === "errors" ? errorTopics(ans, 5).map((e) => `${e.subject}::${e.topic}`) : aggregate(ans).topics.filter((t) => t.reviewDue && t.level !== "forte").map((t) => t.key);
      const wrongIds = new Set(ans.filter((a) => !a.is_correct).map((a) => a.question_id));
      const inFocus = rows.filter((r) => focus.includes(`${r.subject_slug}::${r.topic}`));
      rows = [...inFocus.filter((r) => wrongIds.has(r.id)), ...inFocus.filter((r) => !wrongIds.has(r.id))];
      if (!rows.length) throw new Error(p.mode === "errors" ? "Você ainda não tem erros registrados para treinar." : "Nenhuma revisão pendente agora.");
    } else rows = shuffle(rows);
    rows = rows.slice(0, p.count);
  }
  if (!rows.length) throw new Error("Não há questões disponíveis com esses filtros.");
  ids = rows.map((r) => r.id);
  let simulationId: string | null = null;
  if (p.mode === "simulado" || p.mode === "paper") {
    const { data: sim } = await db.from("edu_simulations").insert({ user_id: userId, course_slug: p.courseSlug, mode: p.mode === "paper" ? "prova_anterior" : "personalizado", config: p, question_ids: ids, paper_id: p.paperId ?? null }).select("id").single();
    simulationId = sim.id;
  }
  const { data: legal } = await db.from("edu_legal_sources").select("id,reference,version,checked_at,status,url");
  const lmap = new Map((legal ?? []).map((l: any) => [l.id, l]));
  return {
    simulationId,
    questions: rows.map((r) => ({ id: r.id, subject: r.subject_slug, topic: r.topic, difficulty: r.difficulty, stem: r.stem, options: r.options, origin: effectiveOrigin(r), banca: r.origin === "real" ? r.banca : null, concurso: r.origin === "real" ? r.concurso : null, ano: r.origin === "real" ? r.ano : null, cargo: r.origin === "real" ? r.cargo : null, sourceUrl: r.source_url, sourceNote: r.source_note, legal: r.legal_source_id ? lmap.get(r.legal_source_id) ?? null : null })),
  };
}

export async function answer(userId: string, p: { questionId: string; chosen: string; timeMs: number; simulationId?: string | null; courseSlug?: string | null }) {
  const db = await admin();
  if (p.simulationId) {
    const { data: sim } = await db.from("edu_simulations").select("user_id,question_ids,finished_at").eq("id", p.simulationId).maybeSingle();
    if (!sim || sim.user_id !== userId || sim.finished_at || !sim.question_ids.includes(p.questionId)) throw new Error("Simulado inválido ou encerrado");
    const { data: dup } = await db.from("edu_bank_answers").select("id").eq("simulation_id", p.simulationId).eq("question_id", p.questionId).maybeSingle();
    if (dup) throw new Error("Questão já respondida neste simulado");
  }
  const { data: key } = await db.from("edu_bank_keys").select("correct,explanation,concept").eq("question_id", p.questionId).single();
  if (!key) throw new Error("Questão sem gabarito");
  const isCorrect = key.correct === p.chosen;
  await db.from("edu_bank_answers").insert({ user_id: userId, question_id: p.questionId, chosen: p.chosen, is_correct: isCorrect, time_ms: Math.max(0, Math.min(p.timeMs, 3_600_000)), mode: p.simulationId ? "simulado" : "practice", simulation_id: p.simulationId ?? null, course_slug: p.courseSlug ?? null });
  const g = await game(db, userId);
  const streak = nextStreak({ streak: g.streak, last_day: g.last_day }, today());
  await db.from("edu_gamification").upsert({ user_id: userId, xp: g.xp + (isCorrect ? 10 : 3), streak, best_streak: Math.max(g.best_streak, streak), last_day: today(), updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  return { isCorrect, correct: key.correct, explanation: key.explanation, concept: key.concept };
}

export async function finishSimulation(userId: string, id: string) {
  const db = await admin();
  const { data: sim } = await db.from("edu_simulations").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!sim) throw new Error("Simulado não encontrado");
  const { data } = await db.from("edu_bank_answers").select("question_id,is_correct,time_ms,created_at,course_slug,edu_bank_questions(subject_slug,topic,difficulty)").eq("simulation_id", id);
  const rows: AnswerRow[] = (data ?? []).map((r: any) => ({ ...r, subject_slug: r.edu_bank_questions.subject_slug, topic: r.edu_bank_questions.topic, difficulty: r.edu_bank_questions.difficulty }));
  const st = aggregate(rows);
  const total = sim.question_ids.length;
  const duration = Math.round((Date.now() - new Date(sim.started_at).getTime()) / 1000);
  const result = { answered: st.total, blank: total - st.total, subjects: st.subjects, topics: st.topics.map(({ key, subject, topic, correct, total, accuracy }) => ({ key, subject, topic, correct, total, accuracy })) };
  if (!sim.finished_at) await db.from("edu_simulations").update({ finished_at: new Date().toISOString(), correct: st.correct, total, duration_s: duration, result }).eq("id", id);
  const { data: history } = await db.from("edu_simulations").select("id,finished_at,correct,total").eq("user_id", userId).not("finished_at", "is", null).order("finished_at").limit(20);
  return { correct: st.correct, total, accuracy: Math.round((st.correct / Math.max(1, total)) * 100), durationS: sim.duration_s ?? duration, ...result, history: history ?? [] };
}

export async function savePlan(userId: string, p: { courseSlug: string; hoursPerDay: number; days: number[]; examDate?: string | null; level?: string | null }) {
  const db = await admin();
  const cat = await catalog(db);
  const c = cat.courses.find((x: any) => x.slug === p.courseSlug);
  if (!c) throw new Error("Curso não encontrado");
  const stats = aggregate(await answers(db, userId));
  const plan = { ...buildStudyPlan({ subjects: c.subjects.map((s: string) => ({ slug: s, name: cat.subjects.get(s)?.name ?? s })), hoursPerDay: p.hoursPerDay, days: p.days, examDate: p.examDate, mastery: stats.subjects }), courseSlug: p.courseSlug, input: p };
  await db.from("edu_gamification").upsert({ user_id: userId, selected_course: p.courseSlug, plan, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  return plan;
}

export async function startTrail(userId: string, slug: string) {
  const db = await admin();
  const { data: c } = await db.from("edu_catalog_courses").select("title,cargo").eq("slug", slug).maybeSingle();
  if (!c) throw new Error("Curso não encontrado");
  const { data: existing } = await db.from("edu_journeys").select("id").eq("user_id", userId).eq("catalog_course_slug", slug).limit(1).maybeSingle();
  if (existing) return { journeyId: existing.id };
  const { createLearningPlan } = await import("./aulas.server");
  const r: any = await createLearningPlan(userId, `Concurso ${c.title} (${c.cargo}) em 30 dias`);
  await db.from("edu_journeys").update({ catalog_course_slug: slug, prep_type: "concurso" }).eq("id", r.journeyId).eq("user_id", userId);
  await selectCourse(userId, slug);
  return { journeyId: r.journeyId as string };
}

export function edital(text: string) {
  const parts = parseEdital(text);
  return { parts, matched: [...new Set(parts.map((p) => p.subject).filter(Boolean))] as string[], unmatched: parts.filter((p) => !p.subject).map((p) => p.heading) };
}

/** Professor Nexora — responde apenas com dados reais do aluno e do banco (sem IA externa). */
export async function tutor(userId: string, p: { courseSlug: string; action: "analisar" | "estudar" | "explicar" | "plano" | "perguntar"; questionId?: string | null; question?: string | null }) {
  const db = await admin();
  if (p.action === "perguntar") {
    const k = await courseKnowledge(userId, p.question ?? "", p.courseSlug);
    if (!k.hits.length) return { text: "Não encontrei esse assunto no banco deste curso ainda. Reformule com o nome do tema (ex.: \"cadeia de custódia\", \"negação da condicional\") ou pergunte no Assistente." };
    return { text: k.hits.map((h: any) => `• ${h.title}\n${h.text.replace(/^Gabarito oficial definitivo: (Certo|Errado)\.\s*/m, "")}${h.source ? `\nFonte: ${h.source}` : ""}`).join("\n\n") };
  }
  const data = await course(userId, p.courseSlug);
  if (p.action === "explicar" && p.questionId) {
    const { data: a } = await db.from("edu_bank_answers").select("chosen,is_correct").eq("user_id", userId).eq("question_id", p.questionId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!a) return { text: "Responda a questão primeiro — a explicação é liberada após o envio." };
    const { data: k } = await db.from("edu_bank_keys").select("correct,explanation,concept").eq("question_id", p.questionId).single();
    return { text: `${a.is_correct ? "Você acertou" : `Você marcou ${a.chosen}; a correta é ${k.correct}`}. ${k.explanation}\n\nConceito-chave: ${k.concept}` };
  }
  if (p.action === "analisar") {
    if (!data.stats.total) return { text: "Ainda não há respostas suas neste curso. Resolva uma sessão de questões para eu analisar seus erros com dados reais." };
    const weak = data.stats.topics.filter((t) => t.level === "dificuldade").map((t) => `${t.topic} (${t.accuracy}%)`);
    const strong = data.stats.topics.filter((t) => t.level === "forte").map((t) => t.topic);
    return { text: `Você respondeu ${data.stats.total} questões com ${data.stats.accuracy}% de acerto.${weak.length ? `\nMaior dificuldade: ${weak.join(", ")}.` : ""}${strong.length ? `\nPontos fortes: ${strong.join(", ")}.` : ""}${data.errors[0] ? `\nSugestão: ${data.errors[0].needsReviewFirst ? "revise a aula e depois " : ""}treine ${data.errors[0].topic}.` : ""}` };
  }
  if (p.action === "estudar") {
    const unseen = data.subjects.filter((s: any) => !s.performance).map((s: any) => s.name);
    const weak = data.subjects.filter((s: any) => s.performance && s.performance.level !== "forte").sort((a: any, b: any) => (a.performance.accuracy ?? 0) - (b.performance.accuracy ?? 0)).map((s: any) => `${s.name} (${s.performance.accuracy}%)`);
    return { text: `${weak.length ? `Priorize: ${weak.join(", ")}.` : ""}${unseen.length ? `\nAinda não iniciadas: ${unseen.join(", ")}.` : ""}` || "Todas as disciplinas estão com domínio forte. Faça simulados para manter o nível." };
  }
  if (!data.plan) return { text: "Você ainda não montou seu plano. Informe horas por dia, dias disponíveis e data da prova em \"Plano de estudos\"." };
  return { text: `Seu plano prioriza: ${data.plan.allocation.slice(0, 3).map((a: any) => `${a.name} (${a.minutesPerWeek} min/sem, prioridade ${a.priority})`).join("; ")}. Ele se reajusta conforme seu desempenho sempre que você o recalcula.` };
}

export async function flags(userId: string, isAdmin: boolean, resolveId?: string | null) {
  if (!isAdmin) throw new Error("Acesso restrito");
  const db = await admin();
  if (resolveId) await db.from("edu_content_flags").update({ status: "revisado", resolved_at: new Date().toISOString(), resolved_by: userId }).eq("id", resolveId);
  const { data } = await db.from("edu_content_flags").select("id,content_type,content_id,reason,status,created_at").eq("status", "aberto").order("created_at", { ascending: false }).limit(50);
  return data ?? [];
}

/** Molda questões adaptadas a partir das reais (idempotente por derived_key). */
export async function forge(db: DB, subjects: string[]) {
  const { data: reals } = await db.from("edu_bank_questions").select("id,subject_slug,topic,group_key,stem,item_number,banca,concurso,ano,edu_bank_keys(correct,explanation)").eq("origin", "real").eq("status", "active").in("subject_slug", subjects);
  const items: SourceItem[] = (reals ?? []).map((r: any) => { const k = Array.isArray(r.edu_bank_keys) ? r.edu_bank_keys[0] : r.edu_bank_keys; return k ? { ...r, correct: k.correct, explanation: k.explanation } : null; }).filter(Boolean);
  const forged = forgeVariants(items);
  if (!forged.length) return { created: 0 };
  const { data: existing } = await db.from("edu_bank_questions").select("derived_key").in("derived_key", forged.map((f) => f.derived_key));
  const have = new Set((existing ?? []).map((e: any) => e.derived_key));
  let created = 0;
  for (const f of forged.filter((x) => !have.has(x.derived_key))) {
    const { data: row, error } = await db.from("edu_bank_questions").insert({ subject_slug: f.subject_slug, topic: f.topic, difficulty: f.difficulty, stem: f.stem, options: f.options, origin: "adaptada", source_note: f.source_note, derived_from: f.derived_from, derived_key: f.derived_key, status: "active" }).select("id").single();
    if (error || !row) continue;
    const { error: kErr } = await db.from("edu_bank_keys").insert({ question_id: row.id, correct: f.correct, explanation: f.explanation, concept: f.concept });
    if (kErr) { await db.from("edu_bank_questions").delete().eq("id", row.id); continue; }
    created++;
  }
  return { created };
}

/** Responde perguntas abertas sobre o curso usando apenas o banco (questões, aulas e leis) — sem IA externa. */
export async function courseKnowledge(userId: string, question: string, slug?: string | null) {
  const db = await admin();
  const g = await game(db, userId);
  const courseSlug = slug ?? g.selected_course;
  if (!courseSlug) return { course: null, hits: [] as any[], text: "" };
  const { data: c } = await db.from("edu_catalog_courses").select("slug,title,subjects").eq("slug", courseSlug).maybeSingle();
  if (!c) return { course: null, hits: [], text: "" };
  const [qs, subj, legal] = await Promise.all([
    db.from("edu_bank_questions").select("id,subject_slug,topic,stem,origin,banca,concurso,ano,source_url,item_number,edu_bank_keys(correct,explanation,concept)").eq("status", "active").in("subject_slug", c.subjects).limit(2000),
    db.from("edu_catalog_subjects").select("slug,name,modules").in("slug", c.subjects),
    db.from("edu_legal_sources").select("id,title,reference,url,status"),
  ]);
  const docs: KnowledgeDoc[] = [];
  for (const q of qs.data ?? []) {
    const k = Array.isArray(q.edu_bank_keys) ? q.edu_bank_keys[0] : q.edu_bank_keys;
    if (!k) continue;
    const src = q.origin === "real" ? `${q.banca} — ${q.concurso}, item ${q.item_number}` : q.origin === "adaptada" ? "Questão adaptada de prova real" : "Questão Nexora";
    docs.push({ id: q.id, kind: "questao", title: `${q.topic} (${k.concept})`, text: `${splitItem(q.stem).claim}\n${k.explanation}`, source: src });
  }
  for (const s of subj.data ?? []) for (const m of s.modules ?? []) docs.push({ id: `${s.slug}:${m.title ?? m.name}`, kind: "aula", title: `${s.name} — ${m.title ?? m.name ?? ""}`, text: (m.lessons ?? []).map((l: any) => typeof l === "string" ? l : `${l.title ?? ""} ${l.summary ?? ""}`).join("; ") });
  for (const l of legal.data ?? []) docs.push({ id: l.id, kind: "lei", title: l.title, text: l.reference ?? "", source: l.url });
  const hits = rankDocs(question, docs, 4).map((h) => h.d);
  if (!hits.length) return { course: c.title, hits: [], text: "" };
  const text = [`Base do curso ${c.title} (banco Nexora de questões e aulas):`, ...hits.map((h) => `- [${h.kind}] ${h.title}: ${h.text.replace(/\s+/g, " ").slice(0, 600)}${h.source ? ` (fonte: ${h.source})` : ""}`)].join("\n");
  return { course: c.title, hits, text };
}
