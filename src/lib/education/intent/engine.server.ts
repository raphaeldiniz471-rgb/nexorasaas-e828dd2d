/**
 * Educational Intent Engine — ENTENDER → INTENÇÃO → ENTIDADES → CONTEXTO → MEMÓRIA → FALTANTES
 * → PERGUNTAR SÓ O NECESSÁRIO → DADOS → AÇÃO (orquestrador existente) → REGISTRO → ADAPTAÇÃO → PRÓXIMO PASSO.
 * Sem IA externa. Escritas apenas no servidor.
 */
import type { AssistantPlan } from "@/lib/assistant/agent.server";
import { resolve, type Resolution } from "./resolver";
import { DELEGATED, PREPARE } from "./lexicon";
import { absorb, applyExplicitStudyContext, describeAvailability, difficultyFollowUp, missingSlots, question, type Profile, type SlotId } from "./slots";
import { normalize } from "./normalize";
import { conceptFromHistory, simplify } from "./explain";
import type { Target } from "./entities";

type DB = any;
type Dialog = { user_id: string; active_target_key: string | null; pending_slot: string | null; queue: string[]; last_intent: string | null; last_topic: string | null; explain_depth: number; difficulty_pref: string | null; pedagogical_context: Record<string, unknown> };
type Turn = { userId: string; message: string; history?: { role: string; content: string }[]; journeyId?: string | null };

const link = (id: string, label = "Abrir meus estudos") => `\n\n[${label}](/estudos/${id})`;
const plan = (reply: string, intent: string, suggestions: { label: string; prompt: string }[] = []): AssistantPlan => ({ reply, intent: `edu_${intent.toLowerCase()}`, actions: [], suggestions });
const EXAM_CATS = new Set(["enem", "vestibular"]);

async function admin(): Promise<DB> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function loadDialog(db: DB, userId: string): Promise<Dialog> {
  const { data } = await db.from("edu_dialog_state").select("*").eq("user_id", userId).maybeSingle();
  return data ?? { user_id: userId, active_target_key: null, pending_slot: null, queue: [], last_intent: null, last_topic: null, explain_depth: 0, difficulty_pref: null, pedagogical_context: {} };
}
async function saveDialog(db: DB, d: Dialog) {
  const { error } = await db.from("edu_dialog_state").upsert({ ...d, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) console.error("[edu-intent] dialog", error.message);
}
async function loadProfile(db: DB, userId: string, key: string | null): Promise<(Profile & { id?: string; journey_id?: string | null; preferences?: Record<string, unknown> | null }) | null> {
  if (!key) return null;
  const { data } = await db.from("edu_learner_profiles").select("*").eq("user_id", userId).eq("target_key", key).maybeSingle();
  return data;
}
async function saveProfile(db: DB, userId: string, p: Profile & { journey_id?: string | null; preferences?: Record<string, unknown> | null }) {
  const row = { user_id: userId, target_key: p.target_key, target_label: p.target_label, category: p.category, journey_id: p.journey_id ?? null, goal: p.goal ?? null, target_course: p.target_course ?? null, experience: p.experience ?? null, declared_level: p.declared_level ?? null, availability: p.availability ?? {}, minutes_per_day: p.minutes_per_day ?? null, deadline: p.deadline ?? null, no_deadline: !!p.no_deadline, difficulties: p.difficulties ?? [], preferences: p.preferences ?? {}, field_sources: p.field_sources ?? {}, updated_at: new Date().toISOString() };
  const { error } = await db.from("edu_learner_profiles").upsert(row, { onConflict: "user_id,target_key" });
  if (error) throw new Error(error.message);
}
async function logEvent(db: DB, userId: string, message: string, r: Resolution, action: string, result: Record<string, unknown>) {
  await db.from("edu_intent_events").insert({ user_id: userId, message: message.slice(0, 2000), intents: r.intents.slice(0, 5), entities: r.entities, confidence: r.confidence, action, result }).then(({ error }: any) => error && console.error("[edu-intent] log", error.message));
}

/** Jornada ativa: a do perfil do alvo, senão a mais recente em aberto. */
async function activeJourney(db: DB, userId: string, profile?: { journey_id?: string | null } | null) {
  if (profile?.journey_id) {
    const { data } = await db.from("edu_journeys").select("*").eq("id", profile.journey_id).eq("user_id", userId).maybeSingle();
    if (data && data.state !== "COMPLETED") return data;
  }
  const { data } = await db.from("edu_journeys").select("*").eq("user_id", userId).neq("state", "COMPLETED").order("updated_at", { ascending: false }).limit(1).maybeSingle();
  return data ?? null;
}

function targetFrom(r: Resolution): Target | undefined {
  if (r.entities.target) return r.entities.target;
  const s = r.entities.subjects[0];
  if (s) return { key: `materia-${s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\W+/g, "-")}`, label: s, category: "geral", arbitrary: false };
  return undefined;
}

/* ───────── coleta de contexto + finalização ───────── */
async function collectOrFinalize(db: DB, t: Turn, d: Dialog, p: Profile & { journey_id?: string | null; preferences?: Record<string, unknown> | null }, intro: string | null, r: Resolution): Promise<AssistantPlan> {
  const missing = missingSlots(p);
  // Sem data: não bloqueia quando a categoria não tem prova fixa conhecida
  if (missing.length) {
    const slot = missing[0];
    const q = question(slot, p);
    d.pending_slot = slot; d.active_target_key = p.target_key; d.last_intent = "PREPARE";
    await saveDialog(db, d);
    const known = "";
    await logEvent(db, t.userId, t.message, r, `ask_slot:${slot}`, { target: p.target_key, missing });
    return plan(`${intro ? intro + "\n\n" : ""}${known ? known + "\n\n" : ""}**${q.text}**\n${q.options.map((o) => `- ${o}`).join("\n")}\n\nPode responder com suas palavras.`, "collect_" + slot, q.options.map((o) => ({ label: o, prompt: o })));
  }
  // Assunto + dificuldade coletados → aula completa no chat
  if (p.preferences?.first_subject) return await chatLesson(db, t, d, p, r);
  // Tudo coletado → jornada (reusa/atualiza, nunca duplica)
  const { startJourney, applyLearnerProfile } = await import("@/lib/education/orchestrator.server");
  let j = await activeJourney(db, t.userId, p);
  if (!j || (p.journey_id == null && !String(j.goal).toLowerCase().includes(p.target_label.toLowerCase()))) {
    const s = await startJourney(t.userId, `Preparar para ${p.target_label}`);
    const { data } = await db.from("edu_journeys").select("*").eq("id", s.journeyId).single();
    j = data;
  }
  p.journey_id = j.id;
  await saveProfile(db, t.userId, p);
  await applyLearnerProfile(t.userId, j.id, { minutesPerDay: p.minutes_per_day, examDate: p.deadline, profile: { goal: p.goal, course: p.target_course, experience: p.experience, level: p.declared_level, availability: p.availability, difficulties: p.difficulties } });
  const { count } = await db.from("edu_mastery").select("id", { count: "exact", head: true }).eq("journey_id", j.id).gt("attempts", 0);
  const history = (count ?? 0) > 0;
  d.pending_slot = null; d.active_target_key = p.target_key; d.last_intent = "PREPARE";
  const nextQ = d.queue.shift();
  await saveDialog(db, d);
  await logEvent(db, t.userId, t.message, r, history ? "use_history" : "run_diagnostic", { journeyId: j.id });
  const course = p.target_course ? ` com foco em **${p.target_course}**` : "";
  const body = history
    ? `Perfil atualizado para **${p.target_label}**${course}. Você já tem histórico, então não vou repetir o diagnóstico: recalculei o plano pelos seus resultados.${j.next_action?.title ? `\n\n**Próximo passo:** ${j.next_action.title}` : ""}`
    : `Tudo pronto para **${p.target_label}**${course}.\n${knownSummary(p)}\n\n${p.declared_level === "Não sei" ? "Como você não sabe seu nível, " : ""}o próximo passo é um **diagnóstico curto** para medir seu nível real em cada matéria — depois monto o plano e começo a primeira aula. Nenhuma aprovação é garantida, mas o plano vai priorizar o que mais pesa para você.`;
  return plan(`${body}${nextQ ? `\n\nDepois, seguimos com: ${label(nextQ)}.` : ""}${link(j.id, history ? "Abrir meus estudos" : "Fazer o diagnóstico")}`, "prepare_ready", [{ label: "O que devo estudar?", prompt: "O que eu devo estudar agora?" }]);
}

async function chatLesson(db: DB, t: Turn, d: Dialog, p: Profile, r: Resolution): Promise<AssistantPlan> {
  const subject = String(p.preferences!.first_subject);
  const hp = String(p.preferences!.hard_part ?? "");
  const focus = hp && hp !== "__inicio__" ? hp : subject;
  const { researchTopic, buildLessonSections } = await import("@/lib/education/brains.server");
  const sing = focus.replace(/ções\b/i, "ção").replace(/s\b/i, "");
  let mat = await researchTopic(focus, "").catch(() => null);
  const onTopic = (m: typeof mat) => !!m && m.material.length >= 300 && m.evidence.some((e) => normalize(e.title).includes(normalize(sing).slice(0, 5)));
  if (!onTopic(mat) && sing !== focus) { const m2 = await researchTopic(sing, "").catch(() => null); if (onTopic(m2)) mat = m2; }
  if ((!mat || mat.material.length < 300) && focus !== subject) mat = await researchTopic(subject, "").catch(() => null);
  d.pending_slot = null; d.active_target_key = p.target_key; d.last_intent = "START_LESSON"; d.last_topic = focus; d.explain_depth = 0;
  await saveDialog(db, d);
  const sections = mat ? buildLessonSections(focus, mat.material, "padrao", subject).filter((x) => x.kind !== "check") : [];
  await logEvent(db, t.userId, t.message, r, sections.length ? "chat_lesson" : "chat_lesson_no_sources", { subject, focus });
  if (!sections.length) return plan(`Não consegui encontrar agora fontes confiáveis sobre **${focus}** para montar a aula. Pode me dizer o assunto de outra forma (por exemplo, "frações" ou "concordância verbal")?`, "edu_lesson_retry");
  const body = sections.map((x) => `### ${x.title}\n${x.text}`).join("\n\n");
  const src = mat!.evidence.map((e) => `[${e.title}](${e.url})`).join(" · ");
  const why = hp && hp !== "__inicio__" ? `Como você tem mais dificuldade em **${hp}**, a aula começa por aí.` : `Vamos começar ${subject} do início.`;
  return plan(`## Aula: ${focus} (${p.target_label})\n${why}\n\n${body}\n\n**Agora é com você:** explique com suas palavras a ideia principal de ${focus}. Se algo não ficou claro, diga "não entendi" que eu explico de outro jeito.${src ? `\n\nFontes: ${src}` : ""}`, "edu_chat_lesson", [{ label: "Não entendi", prompt: "Não entendi" }, { label: "Exercícios", prompt: `Quero exercícios de ${focus}` }, { label: "Próximo assunto", prompt: `Quero estudar outro assunto de ${p.target_label}` }]);
}

function knownSummary(p: Profile) {
  const f = [p.goal && `objetivo: ${p.goal}${p.target_course ? ` (${p.target_course})` : ""}`, p.experience && `experiência: ${p.experience}`, p.declared_level && `nível informado: ${p.declared_level}`, (p.minutes_per_day || p.availability?.varies) && `tempo: ${describeAvailability(p.availability) || `${p.minutes_per_day} min/dia`}`, p.deadline ? `data: ${p.deadline.split("-").reverse().join("/")}` : p.no_deadline ? "sem data definida" : null].filter(Boolean);
  return f.length ? `Já anotei — ${f.join("; ")}.` : "";
}

const LABELS: Record<string, string> = { CREATE_SIMULATION: "o simulado", CREATE_EXERCISES: "exercícios", REVIEW_TOPIC: "a revisão", START_LESSON: "a aula", SEARCH_VIDEO: "vídeos", SHOW_PROGRESS: "seu progresso" };
const label = (i: string) => LABELS[i] ?? i.toLowerCase().replace(/_/g, " ");

/* ───────── ponto de entrada ───────── */
export async function runEducationTurn(t: Turn, bypassPending = false): Promise<AssistantPlan | null> {
  const db = await admin();
  const d = await loadDialog(db, t.userId);
  const profile0 = await loadProfile(db, t.userId, d.active_target_key);
  const j0 = t.journeyId ? await activeJourney(db, t.userId, { journey_id: t.journeyId }) : await activeJourney(db, t.userId, profile0);
  const r = resolve(t.message, { pendingSlot: bypassPending ? null : d.pending_slot, lastIntent: d.last_intent, hasJourney: !!j0 });
  const aulas = await aulasCommand(db, t, j0).catch((e) => plan((e as Error).message, "error"));
  if (aulas) return aulas;

  if (r.decision === "ignore") {
    if (d.pending_slot && r.primary == null) { d.pending_slot = null; await saveDialog(db, d); }
    return null;
  }
  if (r.decision === "delegate") {
    // documentos/explicações seguem nos motores existentes; guardamos o tema para "não entendi"
    if (r.entities.topic || r.entities.subjects[0]) { d.last_topic = r.entities.topic ?? r.entities.subjects[0]; d.explain_depth = 0; d.last_intent = r.primary; await saveDialog(db, d); }
    await logEvent(db, t.userId, t.message, r, "delegate", { to: r.primary });
    return null;
  }

  try {
    // Resposta a pergunta pendente
    if (r.decision === "slot_answer" && d.pending_slot && !["first_subject", "hard_part"].includes(d.pending_slot) && (/\?\s*$/.test(t.message.trim()) || r.intents.some((i) => (i.score >= 1.5 && !PREPARE.has(i.intent)) || i.score >= 2.5 || DELEGATED.has(i.intent)))) return runEducationTurn(t, true);
    if (r.decision === "slot_answer" && d.pending_slot) {
      if (d.pending_slot === "difficulty_part" && j0) return await difficulty(db, t, d, r, j0, profile0, true);
      if (profile0) {
        const { profile, filled } = absorb(profile0, t.message, r.entities, d.pending_slot as SlotId);
        if (!filled.length) {
          // Não é resposta à pergunta pendente: trata como mensagem nova (a pergunta continua guardada para "continuar").
          if (!["first_subject", "hard_part"].includes(d.pending_slot) && (r.intents.length || /\?/.test(t.message) || r.normalized.split(" ").length > 3)) return runEducationTurn(t, true);
          const q = question(d.pending_slot as SlotId, profile0);
          return plan(`Não consegui entender essa resposta. ${q.text}`, "collect_retry", q.options.map((o) => ({ label: o, prompt: o })));
        }
        await saveProfile(db, t.userId, { ...profile0, ...profile });
        return await collectOrFinalize(db, t, d, { ...profile0, ...profile }, null, r);
      }
    }

    const intents = r.intents.map((i) => i.intent);
    const primary = r.primary!;
    // fila de intenções secundárias (ordem lógica)
    const rest = intents.slice(1).filter((i) => ["CREATE_SIMULATION", "CREATE_EXERCISES", "REVIEW_TOPIC", "SEARCH_VIDEO", "START_LESSON"].includes(i) && i !== primary);
    if (rest.length && /\b(e depois|depois|em seguida|e entao)\b/.test(r.normalized)) d.queue = [...rest, ...d.queue.filter((q) => !rest.includes(q))];

    if (PREPARE.has(primary) || (primary === "IDENTIFY_DIFFICULTY" && r.entities.target)) {
      const target = targetFrom(r) ?? (profile0 ? { key: profile0.target_key, label: profile0.target_label, category: profile0.category as Target["category"], arbitrary: false } : undefined);
      if (!target) return plan("Claro! Para qual prova, concurso, curso ou matéria você quer se preparar?", "ask_target", [{ label: "ENEM", prompt: "Quero me preparar para o ENEM" }, { label: "Concurso público", prompt: "Quero estudar para concurso público" }]);
      const existing = await loadProfile(db, t.userId, target.key);
      const base = existing ?? { target_key: target.key, target_label: target.label, category: target.category, field_sources: {} };
       const { profile: absorbed } = absorb(base, t.message, r.entities, null);
       const profile = applyExplicitStudyContext(absorbed, r.entities);
      if (!existing && EXAM_CATS.has(target.category) === false && target.category !== "concurso") profile.no_deadline = profile.deadline ? false : profile.no_deadline;
      if (!existing) {
        // jornada anterior com o mesmo alvo? reaproveita
        const { data: js } = await db.from("edu_journeys").select("id,goal").eq("user_id", t.userId).neq("state", "COMPLETED");
        const match = (js ?? []).find((x: { goal: string }) => x.goal.toLowerCase().includes(target.label.toLowerCase()));
        if (match) (profile as any).journey_id = match.id;
      }
      // Cada novo pedido de estudo recomeça as perguntas da sessão: nada é presumido de conversas anteriores.
      const subj0 = r.entities.target?.category === "geral" ? null : r.entities.subjects[0] ?? null;
       profile.preferences = { ...(profile.preferences ?? {}), first_subject: subj0 ?? profile.preferences?.first_subject ?? (target.category === "geral" ? target.label : null), hard_part: r.entities.difficulty?.part ?? r.entities.subtopic ?? profile.preferences?.hard_part ?? null };
       d.pedagogical_context = { subject: profile.preferences.first_subject ?? null, topic: r.entities.topic ?? profile.preferences.hard_part ?? profile.preferences.first_subject ?? null, subtopic: r.entities.subtopic ?? null, objective: r.entities.objective ?? null, target: target.label };
      await saveProfile(db, t.userId, profile);
      if (!r.entities.difficulty && r.entities.subjects[0] && r.entities.target && (profile as any).journey_id) {
        const { markDifficulty } = await import("@/lib/education/orchestrator.server");
        const f = await markDifficulty(t.userId, (profile as any).journey_id, r.entities.subjects[0]).catch(() => null);
        if (f?.affected) await logEvent(db, t.userId, t.message, r, "focus_subject", { subject: r.entities.subjects[0], affected: f.affected });
      }
      if (r.entities.difficulty?.subject && (profile as any).journey_id) {
        const { markDifficulty } = await import("@/lib/education/orchestrator.server");
        await markDifficulty(t.userId, (profile as any).journey_id, r.entities.difficulty.subject, r.entities.difficulty.part);
      }
      const intro = `Ótimo, vamos estudar para **${target.label}**.${primary === "GOAL_TO_PASS" ? " Não prometo aprovação, mas vou te ajudar com um estudo concreto." : ""}`;
      return await collectOrFinalize(db, t, d, profile, intro, r);
    }

    switch (primary) {
      case "CONTINUE_STUDY":
      case "RESUME_COURSE": {
        if (d.queue.length) { const next = d.queue.shift()!; await saveDialog(db, d); return await dispatch(db, t, d, { ...r, primary: next }, j0, profile0); }
        if (d.pending_slot && profile0) return await collectOrFinalize(db, t, d, profile0, "Continuando a configuração dos seus estudos.", r);
        return await dispatch(db, t, d, r, j0, profile0);
      }
      default:
        return await dispatch(db, t, d, r, j0, profile0);
    }
  } catch (e) {
    const msg = (e as Error).message || "falha";
    await logEvent(db, t.userId, t.message, r, "error", { error: msg });
    const jid = j0?.id;
    return plan(`${/diagn[oó]stico/i.test(msg) ? "Antes disso, você precisa concluir o diagnóstico inicial." : msg}${jid ? link(jid) : ""}`, "error");
  }
}

async function dispatch(db: DB, t: Turn, d: Dialog, r: Resolution, j: any, profile: any): Promise<AssistantPlan | null> {
  const orch = await import("@/lib/education/orchestrator.server");
  const intent = r.primary!;
  const subj = r.entities.subjects[0] ?? r.entities.topic;
  const needJourney = () => plan("Ainda não temos uma preparação ativa. Para qual prova, concurso ou matéria você quer estudar?", "ask_target", [{ label: "ENEM", prompt: "Quero treinar para o ENEM" }, { label: "Concurso", prompt: "Quero estudar para concurso público" }]);
  const done = async (action: string, res: Record<string, unknown>, out: AssistantPlan) => {
    d.last_intent = intent; await saveDialog(db, d); await logEvent(db, t.userId, t.message, r, action, res);
    const q = d.queue[0];
    if (q && !out.reply.includes("Depois")) out.reply += `\n\nQuando terminar, diga **"continuar"** e seguimos com ${label(q)}.`;
    return out;
  };
  const pickNode = async () => {
    if (!subj) return undefined;
    const nodes = await orch.topicNodes(t.userId, j.id, subj);
    if (!nodes.length) return undefined;
    const { data: ms } = await db.from("edu_mastery").select("node_id,mastery").eq("journey_id", j.id).in("node_id", nodes.map((n) => n.id));
    return [...nodes].sort((a, b) => Number(ms?.find((m: any) => m.node_id === a.id)?.mastery ?? 0) - Number(ms?.find((m: any) => m.node_id === b.id)?.mastery ?? 0))[0];
  };

  switch (intent) {
    case "CONTINUE_STUDY":
    case "RESUME_COURSE":
    case "WHAT_TO_STUDY":
    case "CREATE_STUDY_PLAN": {
      if (!j) return needJourney();
      const s = await orch.resumeState(t.userId);
      if (!s) return needJourney();
      const na = s.journey.next_action ?? {};
      const { data: items } = await db.from("edu_plan_items").select("title,day,kind").eq("journey_id", s.journey.id).eq("status", "pending").order("day").limit(3);
      const where = s.openAttempt ? `Você tem uma avaliação em andamento: **${(s.openAttempt as any).edu_assessments?.title}**.` : s.openLesson ? "Você parou no meio de uma aula — vamos terminá-la." : na.title ? `**Próximo passo:** ${na.title}${na.reason ? ` — ${na.reason}` : ""}` : s.journey.state === "DIAGNOSIS_PENDING" ? "Falta fazer o diagnóstico inicial." : "Seu plano está sendo montado.";
      const weak = s.weakest.length ? `\n\n**Prioridades pelos seus resultados:** ${s.weakest.map((w: any) => `${w.title} (${Math.round(w.mastery)}%)`).join(", ")}.` : "";
      const list = items?.length ? `\n\n**Na sequência do plano:**\n${items.map((i: any) => `- ${i.title}`).join("\n")}` : "";
      return done("resume", { journeyId: s.journey.id }, plan(`Retomando **${s.journey.goal}**.\n${where}${weak}${list}${s.dueReviews ? `\n\nRevisões pendentes: ${s.dueReviews}.` : ""}${link(s.journey.id)}`, intent, [{ label: "Começar aula", prompt: "Começar a próxima aula" }, { label: "Como estou indo?", prompt: "Como estou indo?" }]));
    }
    case "SHOW_PROGRESS": case "TRACK_PROGRESS": case "SHOW_GRADES": case "SHOW_PERFORMANCE": {
      if (!j) return needJourney();
      const dash = await orch.dashboard(t.userId, j.id);
      const topics = dash.nodes.filter((n: any) => n.kind === "topic");
      const subjects = dash.nodes.filter((n: any) => n.kind === "subject");
      const evaluated = dash.attempts.filter((a: any) => a.status === "EVALUATED");
      if (!evaluated.length) return done("progress_empty", {}, plan(`Ainda não há resultados em **${j.goal}** para medir seu desempenho — nenhuma avaliação foi concluída. O primeiro passo é o diagnóstico.${link(j.id)}`, intent));
      const bySubject = subjects.map((s: any) => {
        const ms = topics.filter((t2: any) => t2.parent_id === s.id).map((t2: any) => dash.mastery.find((m: any) => m.node_id === t2.id)).filter((m: any) => m && m.attempts > 0);
        return ms.length ? `- ${s.title}: ${Math.round(ms.reduce((a: number, m: any) => a + Number(m.mastery), 0) / ms.length)}% de domínio` : null;
      }).filter(Boolean);
      const last = evaluated.slice(0, 3).map((a: any) => `${Math.round(Number(a.percent))}%`).join(" → ");
      const hard = dash.mastery.filter((m: any) => m.attempts > 0).sort((a: any, b: any) => a.mastery - b.mastery).slice(0, 3).map((m: any) => topics.find((x: any) => x.id === m.node_id)?.title).filter(Boolean);
      return done("progress", { journeyId: j.id }, plan(`**Seu desempenho em ${j.goal}** (dados reais):\n\n${bySubject.join("\n") || "- Domínio ainda sem medição por matéria."}\n\n**Últimas avaliações (mais recente primeiro):** ${last}\n**Tempo estudado:** ${j.study_minutes ?? 0} min\n${hard.length ? `**Onde está mais difícil:** ${hard.join(", ")}\n` : ""}${j.next_action?.title ? `\n**Próximo passo:** ${j.next_action.title}` : ""}${link(j.id)}`, intent));
    }
    case "REVIEW_TOPIC": case "CREATE_REVIEW": case "CREATE_EXERCISES": case "PRACTICE": {
      if (!j) return needJourney();
      const node = await pickNode();
      if (subj && !node) return done("no_node", { subj }, plan(`Não encontrei **${subj}** no currículo de ${j.goal}. Quer que eu revise o próximo assunto do plano?`, intent, [{ label: "Sim", prompt: "Quero revisar o próximo assunto" }]));
      const kind = intent.includes("REVIEW") ? "review" : "exercise";
      const a = await orch.createActivity(t.userId, j.id, kind, node?.id);
      return done(kind, { ...a, node: node?.title }, plan(`${kind === "review" ? "Revisão personalizada" : "Lista de exercícios"} criada${node ? ` sobre **${node.title}** (seu ponto mais fraco nessa matéria)` : " para o próximo assunto do plano"}${d.difficulty_pref ? `, preferência de dificuldade: ${d.difficulty_pref}` : ""}. As respostas ficam bloqueadas depois do envio.\n\n[Responder agora](/estudos/${j.id})`, intent));
    }
    case "CREATE_SIMULATION": case "CREATE_TEST": {
      if (!j) return needJourney();
      const a = await orch.createActivity(t.userId, j.id, "simulation");
      return done("simulation", a, plan(`Simulado de **${j.goal}** criado com questões distribuídas pelas matérias do seu currículo.\n\n[Começar o simulado](/estudos/${j.id})`, intent));
    }
    case "CREATE_DIAGNOSTIC": {
      if (!j) return needJourney();
      return done("diagnostic_link", {}, plan(j.state === "DIAGNOSIS_PENDING" ? `Seu diagnóstico de **${j.goal}** está pronto para começar.${link(j.id, "Fazer o diagnóstico")}` : `Você já fez o diagnóstico de **${j.goal}**; para medir seu nível de novo sem repetir o inicial, criei a opção de simulado.${link(j.id)}`, intent, [{ label: "Fazer simulado", prompt: "Quero fazer um simulado" }]));
    }
    case "START_LESSON": {
      if (!j) return needJourney();
      const node = await pickNode();
      const l = await orch.openLesson(t.userId, j.id, node?.id);
      return done("lesson", l, plan(`Aula aberta${node ? ` sobre **${node.title}**` : ""}. Vou explicar, perguntar e dar pistas antes de mostrar a resposta.\n\n[Abrir a aula](/estudos/${j.id})`, intent));
    }
    case "IDENTIFY_DIFFICULTY": return difficulty(db, t, d, r, j, profile, false);
    case "CHANGE_SUBJECT": case "CHANGE_STUDY_PLAN": {
      if (!j) return needJourney();
      if (!subj) return done("ask_change", {}, plan("Certo. O que você quer mudar: a **matéria em foco**, o **objetivo** ou o **tempo de estudo**?", intent, [{ label: "Matéria em foco", prompt: "Quero focar em matemática" }, { label: "Tempo de estudo", prompt: "Agora tenho 1 hora por dia" }]));
      const res = await orch.markDifficulty(t.userId, j.id, subj);
      return done("focus", res as any, plan(res.affected ? `Pronto: **${subj}** passou a ser prioridade no seu plano de ${j.goal}.${(res.next as any)?.title ? `\n\n**Próximo passo:** ${(res.next as any).title}` : ""}${link(j.id)}` : `Não encontrei ${subj} no currículo de ${j.goal}.`, intent));
    }
    case "CHANGE_DIFFICULTY": {
      const pref = /facil|basico|leve/.test(r.normalized) && !/muito facil|esta facil/.test(r.normalized) ? "mais fácil" : "mais difícil";
      d.difficulty_pref = pref;
      if (profile) await saveProfile(db, t.userId, { ...profile, preferences: { ...(profile.preferences ?? {}), difficulty: pref } });
      return done("difficulty_pref", { pref }, plan(`Anotado: as próximas atividades vão vir **${pref}**. Isso é uma preferência — seu nível medido nas avaliações continua valendo para o plano.`, intent, [{ label: "Criar exercícios", prompt: "Crie exercícios para eu praticar" }]));
    }
    case "SEARCH_VIDEO": {
      const rawTopic = r.entities.topic ?? subj;
      const flat = t.message.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const at = rawTopic ? flat.indexOf(rawTopic) : -1;
      const topic = rawTopic && at >= 0 ? t.message.slice(at, at + rawTopic.length) : rawTopic;
      if (!topic) return plan("Sobre qual assunto você quer um vídeo?", intent);
      const { findVideos } = await import("@/lib/assistant/videos.server");
      const vids = await findVideos(topic, 3);
      if (vids.length && j) await db.from("edu_videos").insert(vids.map((v) => ({ journey_id: j.id, user_id: t.userId, title: v.title, url: v.url, channel: v.channel ?? null })));
      return done("videos", { count: vids.length }, plan(vids.length ? `Vídeos sobre **${topic}**:\n${vids.map((v) => `- [${v.title}](${v.url})`).join("\n")}` : `Não consegui listar vídeos sobre **${topic}** agora. Você pode [buscar direto no YouTube](https://www.youtube.com/results?search_query=${encodeURIComponent(`${topic} aula`)}) ou eu posso te dar uma aula sobre o assunto.`, intent, [{ label: "Aula sobre o tema", prompt: `Me dê uma aula sobre ${topic}` }]));
    }
    case "HELP": {
      if (j) {
        const s = await orch.resumeState(t.userId);
        if (s?.openAttempt) return done("help_attempt", {}, plan(`Claro. Você está em **${(s.openAttempt as any).edu_assessments?.title}**. Abra a questão: eu te dou uma pista, sem entregar a resposta.\n\n[Voltar à atividade](/estudos/${j.id})`, intent));
        if (s?.openLesson) return done("help_lesson", {}, plan(`Claro. Você está no meio de uma aula — diga o que não entendeu ou volte a ela.\n\n[Voltar à aula](/estudos/${j.id})`, intent));
        return dispatch(db, t, d, { ...r, primary: "WHAT_TO_STUDY" }, j, profile);
      }
      return plan("Claro. O que você quer aprender ou preparar hoje?", intent, [{ label: "ENEM", prompt: "Quero treinar para o ENEM" }, { label: "Concurso", prompt: "Quero estudar para concurso" }, { label: "Uma matéria", prompt: "Quero estudar matemática" }]);
    }
    case "SIMPLIFY_EXPLANATION": {
      const fromExplain = d.last_intent && ["EXPLAIN_TOPIC", "ASK_EDUCATIONAL_QUESTION", "SIMPLIFY_EXPLANATION", "START_LESSON"].includes(d.last_intent) ? d.last_topic : null;
      const concept = (r.entities.topic && !/entendi/.test(r.entities.topic) ? r.entities.topic : null) ?? conceptFromHistory(t.history ?? []) ?? fromExplain;
      if (!concept) return plan("Sem problema. Qual parte você não entendeu? Me diga o assunto ou a frase que ficou confusa.", intent);
      const { researchTopic } = await import("@/lib/education/brains.server");
      const mat = await researchTopic(concept, j?.goal ?? "").catch(() => ({ material: "" }));
      const lastAssistant = [...(t.history ?? [])].reverse().find((h) => h.role === "assistant")?.content ?? "";
      d.explain_depth = d.last_topic === concept ? d.explain_depth + 1 : 1;
      d.last_topic = concept;
      const s = simplify(concept, mat.material, lastAssistant, d.explain_depth);
      if (j && d.explain_depth >= 2 && r.entities.subjects[0]) await orch.markDifficulty(t.userId, j.id, r.entities.subjects[0]).catch(() => null);
      return done("simplify", { concept, depth: d.explain_depth, grounded: s.grounded }, plan(s.reply, intent, [{ label: "Entendi", prompt: "Entendi, pode seguir" }, { label: "Ainda não entendi", prompt: "Ainda não entendi" }]));
    }
    default:
      return null;
  }
}

async function difficulty(db: DB, t: Turn, d: Dialog, r: Resolution, j: any, profile: any, answeringPart: boolean): Promise<AssistantPlan> {
  const orch = await import("@/lib/education/orchestrator.server");
  const subject = r.entities.difficulty?.subject ?? r.entities.subjects[0] ?? (answeringPart ? d.last_topic : null);
  const part = r.entities.difficulty?.part ?? (answeringPart ? r.normalized.replace(/^(em|na|no|de)\s+/, "").slice(0, 40) : undefined);
  if (!subject) return plan("Entendi que algo está difícil. Em qual matéria ou assunto?", "edu_ask_difficulty");
  if (profile) await saveProfile(db, t.userId, { ...profile, difficulties: [...(profile.difficulties ?? []), { subject, part, at: new Date().toISOString() }] });
  if (!j) return plan(`Anotei sua dificuldade em **${subject}**. Para eu ajustar um plano, me diga para qual prova ou objetivo você estuda.`, "edu_difficulty_noplan");
  const res = await orch.markDifficulty(t.userId, j.id, subject, part);
  d.last_topic = subject;
  if (!part && !answeringPart) {
    d.pending_slot = "difficulty_part"; await saveDialog(db, d);
    await logEvent(db, t.userId, t.message, r, "difficulty", { subject, affected: res.affected });
    return plan(`${difficultyFollowUp(subject)}\n\n(Já priorizei ${subject} no seu plano de ${j.goal} e agendei revisão.)`, "edu_difficulty_part");
  }
  d.pending_slot = null; d.last_intent = "IDENTIFY_DIFFICULTY";
  const shown = answeringPart && t.message.trim().length <= 40 ? t.message.trim().replace(/[.!]+$/, "") : part ?? subject;
  const fresh = profile ? await loadProfile(db, t.userId, profile.target_key) : null;
  const miss = fresh ? missingSlots(fresh) : [];
  let tail = "";
  if (fresh && miss.length) { const q = question(miss[0], fresh); d.pending_slot = miss[0]; tail = `\n\nPara terminar de configurar: **${q.text}**`; }
  await saveDialog(db, d);
  await logEvent(db, t.userId, t.message, r, "difficulty_part", { subject, part, affected: res.affected });
  return plan(`Anotado: **${shown}** virou prioridade${res.affected ? ` (${res.affected} assunto(s) reprogramado(s))` : ""}. As próximas aulas e revisões começam pela base disso.${(res.next as any)?.title ? `\n\n**Próximo passo:** ${(res.next as any).title}` : ""}${tail}${link(j.id)}`, "edu_difficulty_saved", [{ label: "Começar aula", prompt: `Me dê uma aula de ${part ?? subject}` }]);
}


/* ───────── Comandos operacionais de Aulas (Assistente = cérebro, Aulas = ambiente) ───────── */
async function lastLesson(db: DB, userId: string) {
  const { data } = await db.from("edu_lessons").select("id,journey_id,status,progress_pct").eq("user_id", userId).order("updated_at", { ascending: false }).limit(1).maybeSingle();
  return data;
}
async function aulasCommand(db: DB, t: Turn, j: any): Promise<AssistantPlan | null> {
  const m = normalize(t.message);
  const A = await import("@/lib/education/aulas.server");
  const aula = (l: any) => `\n\n[Abrir aula](/estudos/${l.journey_id}?lesson=${l.id})`;
  if (/\b(pausa|pausar|parar|interromper)\b.*\baula\b/.test(m)) {
    const l = await lastLesson(db, t.userId);
    if (!l || l.status === "COMPLETED") return plan("Você não tem nenhuma aula em andamento para pausar.", "pause_none");
    await A.lessonSession(t.userId, l.id, "pause");
    return plan(`Aula pausada em ${Math.round(Number(l.progress_pct))}%. Quando quiser, diga **"continuar aula"**.${aula(l)}`, "pause_lesson");
  }
  if (/\b(onde parei|continuar (a |minha )?aula|retomar (a |minha )?aula)\b/.test(m)) {
    const l = await lastLesson(db, t.userId);
    if (!l) return null;
    if (l.status !== "COMPLETED") await A.lessonSession(t.userId, l.id, "resume");
    return plan(l.status === "COMPLETED" ? `Sua última aula foi concluída. Posso abrir a próxima do plano.${aula(l)}` : `Você parou em ${Math.round(Number(l.progress_pct))}% da aula. Continue daqui:${aula(l)}`, "resume_lesson", [{ label: "Próxima aula", prompt: "Começar a próxima aula" }]);
  }
  const conv = /\b(transform|converte|vira|gera|cria|faz)\w*\b.*\b(essa|esta|ultima|minha) aula\b.*\b(apostila|pdf|slides?|apresenta\w*|prova|teste|simulado|revisao|lista de exercicios|exercicios)\b/.exec(m) ?? /\b(apostila|pdf|slides?|prova|teste|simulado|revisao|lista de exercicios)\b.*\b(dessa|desta|da ultima|baseada?\w* (n|d)?essa) aula\b/.exec(m);
  if (conv) {
    const l = await lastLesson(db, t.userId);
    if (!l) return plan("Ainda não encontrei nenhuma aula sua para converter. Comece uma aula primeiro.", "convert_none");
    const f = /slide|apresenta/.test(m) ? "slides" : /simulado/.test(m) ? "simulado" : /revisao/.test(m) ? "review" : /exercicio/.test(m) ? "exercises" : /prova|teste/.test(m) ? "test" : "pdf";
    const r: any = await A.lessonToOutput(t.userId, l.id, f);
    if (f === "test") return plan(`Montei uma prova com base nessa aula. As respostas ficam bloqueadas até você enviar tudo.\n\n[Fazer prova](/estudos/${r.journeyId}?attempt=${r.attemptId})`, "lesson_test");
    const id = r.document?.documentId ?? r.document?.id ?? r.document?.jobId;
    return plan(`${f === "slides" ? "Os slides" : f === "review" ? "O material de revisão" : f === "exercises" ? "A lista de exercícios" : f === "simulado" ? "O simulado" : "A apostila"} dessa aula (com o conteúdo real dela) estão sendo produzidos.${id ? `\n\n[Acompanhar](/documentos/${id})` : ""}`, "lesson_convert");
  }
  const { days, minutes } = A.parsePlanRequest(m);
  if (days && /\b(estudar|aprender|plano|preparar|revisar)\b/.test(m)) {
    const r: any = await A.createLearningPlan(t.userId, t.message);
    return plan(`Plano **${r.goal}** ${r.reused ? "atualizado" : "criado"}: ${days} dias${minutes ? `, ${minutes} min por dia` : ""}. Suas tarefas diárias já estão em Aulas.\n\n[Abrir Aulas](/aulas) · [Abrir plano](/estudos/${r.journeyId})`, "create_learning_plan", [{ label: "Começar a primeira aula", prompt: "Começar a próxima aula" }]);
  }
  if (/\b(o que (eu )?(tenho|devo) (para |pra )?estudar hoje|estudos de hoje|aulas? de hoje|minha agenda de estudos)\b/.test(m)) {
    const v: any = await A.todayView(t.userId);
    if (!v.journeys.length) return null;
    const lines = [...v.lessons.map((l: any) => `• Continuar aula (${Math.round(Number(l.progress_pct))}%)`), ...v.tasks.map((i: any) => `• ${i.title} — ${i.minutes} min${i.overdue ? " (atrasada)" : ""}`), ...v.reviews.map((r: any) => `• ${r.title}`)];
    return plan(lines.length ? `Para hoje:\n${lines.slice(0, 8).join("\n")}\n\n[Abrir Aulas](/aulas)` : "Nada pendente para hoje. Quer adiantar a próxima aula?", "today", [{ label: "Próxima aula", prompt: "Começar a próxima aula" }]);
  }
  void j;
  return null;
}
