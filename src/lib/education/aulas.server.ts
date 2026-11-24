/**
 * Aulas — ambiente operacional do sistema educacional existente.
 * Reaproveita edu_* e o orchestrator; sem IA externa; escrita só no servidor.
 */
import { OPERATION, type OperationCode } from "@/lib/credit-engine/policy";
import { interventionFor, type ErrorType } from "./pedagogy";
import { mapWithConcurrency } from "../async-pool";

async function readBatch(tasks: Array<() => PromiseLike<any>>) {
  return mapWithConcurrency(tasks, 6, async (task) => await task());
}

type DB = any;
async function admin(): Promise<DB> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d: string, n: number) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
async function emit(db: DB, userId: string, journeyId: string | null, type: string, payload: Record<string, unknown> = {}) {
  await db.from("edu_events").insert({ user_id: userId, journey_id: journeyId, type, module: "aulas", payload, level: "info" });
}

/** Cobra via Credit Engine: reserva → executa → confirma; se falhar ou reaproveitar, estorna. */
export async function charged<T extends Record<string, unknown>>(userId: string, op: OperationCode, key: string, fn: () => Promise<T & { reused?: boolean }>): Promise<T> {
  const ce = await import("@/lib/credit-engine/engine.server");
  const r: any = await ce.reserveCredits({ userId, operation: op, idempotencyKey: `${op}:${userId}:${key}` });
  if (!r.ok) throw new Error(r.message ?? "Créditos insuficientes para esta ação. Recarregue seus créditos para continuar.");
  try {
    const out = await fn();
    if (r.duplicate) return out;
    if (out.reused) await ce.releaseCredits(r.operationId, "reused_existing"); else await ce.confirmCredits(r.operationId);
    return out;
  } catch (e) { await ce.releaseCredits(r.operationId, "operation_failed"); throw e; }
}

/* ───────── Planos ───────── */
export function parsePlanRequest(msg: string) {
  const m = msg.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  let days: number | null = null;
  const d = m.match(/(\d{1,3})\s*dias?/); if (d) days = Number(d[1]);
  const w = m.match(/(\d{1,2})\s*semanas?/); if (w) days = Number(w[1]) * 7;
  const mo = m.match(/(\d{1,2})\s*mes(es)?/); if (mo) days = Number(mo[1]) * 30;
  if (/\bum mes\b/.test(m)) days = 30; if (/\buma semana\b/.test(m)) days = 7;
  let minutes: number | null = null;
  const h = m.match(/(\d{1,2}(?:[.,]\d)?)\s*h(oras?)?\b/); if (h) minutes = Math.round(Number(h[1].replace(",", ".")) * 60);
  const mi = m.match(/(\d{2,3})\s*min/); if (mi) minutes = Number(mi[1]);
  if (/\buma hora\b/.test(m)) minutes = 60; if (/\bmeia hora\b/.test(m)) minutes = 30;
  return { days, minutes };
}

export async function createLearningPlan(userId: string, message: string) {
  const parsed = parsePlanRequest(message);
  const { courseIntensity } = await import("./engine");
  const intensity = courseIntensity(parsed.days);
  const days = intensity.days;
  const minutes = parsed.minutes ?? intensity.minutesPerDay;
  return charged(userId, OPERATION.EDU_PLAN, `${message.slice(0, 80)}:${today()}`, async () => {
    const orch = await import("./orchestrator.server");
    const j = await orch.startJourney(userId, message);
    const db = await admin();
    const start = today();
    const upd: Record<string, unknown> = { plan_status: "ativo", start_date: start, description: message.slice(0, 500) };
    if (days) { upd.duration_days = days; upd.end_date = addDays(start, days); }
    await db.from("edu_journeys").update(upd).eq("id", j.journeyId).eq("user_id", userId);
    if (minutes || days) await orch.applyLearnerProfile(userId, j.journeyId, { minutesPerDay: minutes, examDate: days ? addDays(start, days) : null }).catch(() => null);
    await emit(db, userId, j.journeyId, "study_plan_created", { days, minutes, resumed: j.resumed });
    return { journeyId: j.journeyId, goal: j.goal, days, minutes, reused: j.resumed };
  });
}

export async function setPlanStatus(userId: string, journeyId: string, status: "ativo" | "pausado" | "concluido" | "arquivado") {
  const db = await admin();
  const { error } = await db.from("edu_journeys").update({ plan_status: status }).eq("id", journeyId).eq("user_id", userId);
  if (error) throw new Error(error.message);
  await emit(db, userId, journeyId, `study_plan_${status}`);
  return { ok: true };
}

export async function changeSchedule(userId: string, journeyId: string, minutesPerDay: number | null, endDate: string | null) {
  const db = await admin();
  const upd: Record<string, unknown> = {};
  if (endDate) upd.end_date = endDate;
  if (Object.keys(upd).length) await db.from("edu_journeys").update(upd).eq("id", journeyId).eq("user_id", userId);
  const orch = await import("./orchestrator.server");
  await orch.applyLearnerProfile(userId, journeyId, { minutesPerDay, examDate: endDate });
  await emit(db, userId, journeyId, "study_plan_updated", { minutesPerDay, endDate });
  return { ok: true };
}

/* ───────── Hoje / Visão geral ───────── */
export async function todayView(userId: string) {
  const db = await admin();
  const t = today();
  const { data: js } = await db.from("edu_journeys").select("id,goal,plan_status,end_date,minutes_per_day,next_action,state").eq("user_id", userId).neq("state", "COMPLETED").order("updated_at", { ascending: false });
  const active = (js ?? []).filter((j: any) => j.plan_status === "ativo");
  const ids = active.map((j: any) => j.id);
  const [items, lessons, reviews] = ids.length ? await Promise.all([
    db.from("edu_plan_items").select("id,journey_id,day,kind,title,minutes,status,node_id").eq("user_id", userId).in("journey_id", ids).lte("day", t).neq("status", "done").order("day").limit(30),
    db.from("edu_lessons").select("id,journey_id,node_id,status,step,progress_pct,updated_at:last_seen_at").eq("user_id", userId).in("journey_id", ids).neq("status", "COMPLETED").order("last_seen_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(10),
    db.from("edu_reviews").select("id,journey_id,title,reason,summary,due_date,status").eq("user_id", userId).eq("status", "pending").lte("due_date", t).order("due_date").limit(10),
  ]) : [{ data: [] }, { data: [] }, { data: [] }];
  return {
    date: t,
    journeys: js ?? [],
    tasks: (items.data ?? []).map((i: any) => ({ ...i, overdue: i.day < t })),
    lessons: lessons.data ?? [],
    reviews: reviews.data ?? [],
  };
}

export async function overview(userId: string) {
  const db = await admin();
  const [js, ls, ats, rv, df, ev, vp, an] = await readBatch([
    () => db.from("edu_journeys").select("id,goal,category,plan_status,start_date,end_date,duration_days,minutes_per_day,state,study_minutes,created_at").eq("user_id", userId).order("updated_at", { ascending: false }),
    () => db.from("edu_lessons").select("id,journey_id,node_id,status,step,progress_pct,active_seconds,updated_at:last_seen_at,completed_at").eq("user_id", userId).order("last_seen_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(100),
    () => db.from("edu_attempts").select("id,assessment_id,status,percent,evaluated_at,result").eq("user_id", userId).order("started_at", { ascending: false }).limit(50),
    () => db.from("edu_reviews").select("*").eq("user_id", userId).order("due_date").limit(50),
    () => db.from("edu_difficulties").select("*").eq("user_id", userId).eq("status", "open").order("severity", { ascending: false }).limit(20),
    () => db.from("edu_events").select("type,created_at,payload").eq("user_id", userId).order("created_at", { ascending: false }).limit(60),
    () => db.from("edu_video_progress").select("status").eq("user_id", userId),
    () => db.from("edu_answers").select("is_correct,verdict").eq("user_id", userId).limit(2000),
  ]);
  const nodeIds = [...new Set((ls.data ?? []).map((l: any) => l.node_id))];
  const { data: nodes } = nodeIds.length ? await db.from("edu_curriculum_nodes").select("id,title").in("id", nodeIds) : { data: [] };
  const title = new Map((nodes ?? []).map((n: any) => [n.id, n.title]));
  const aIds = (ats.data ?? []).map((a: any) => a.assessment_id);
  const { data: asm } = aIds.length ? await db.from("edu_assessments").select("id,title,kind").in("id", aIds) : { data: [] };
  const aMap = new Map((asm ?? []).map((a: any) => [a.id, a]));
  const days = new Set((ev.data ?? []).map((e: any) => String(e.created_at).slice(0, 10)));
  let streak = 0; for (let d = today(); days.has(d); d = addDays(d, -1)) streak++;
  const answers = an.data ?? [];
  return {
    journeys: js.data ?? [],
    lessons: (ls.data ?? []).map((l: any) => ({ ...l, title: title.get(l.node_id) ?? "Aula" })),
    attempts: (ats.data ?? []).map((a: any) => ({ ...a, title: (aMap.get(a.assessment_id) as any)?.title, kind: (aMap.get(a.assessment_id) as any)?.kind })),
    reviews: rv.data ?? [],
    difficulties: df.data ?? [],
    history: ev.data ?? [],
    stats: {
      minutes: (js.data ?? []).reduce((s: number, j: any) => s + Number(j.study_minutes ?? 0), 0),
      lessonsDone: (ls.data ?? []).filter((l: any) => l.status === "COMPLETED").length,
      answered: answers.length,
      correct: answers.filter((a: any) => a.is_correct).length,
      partial: answers.filter((a: any) => a.verdict === "parcial").length,
      videosDone: (vp.data ?? []).filter((v: any) => v.status === "completed").length,
      streak,
    },
  };
}

/* ───────── Aula: retomada, sessões, vídeo ───────── */
export async function saveLessonProgress(userId: string, lessonId: string, p: { step: number; total: number; drafts?: Record<string, string>; videoPosition?: number; activeDelta?: number }) {
  const db = await admin();
  const { data: l } = await db.from("edu_lessons").select("id,journey_id,active_seconds,status").eq("id", lessonId).eq("user_id", userId).single();
  if (!l) throw new Error("Aula não encontrada.");
  const pct = p.total > 1 ? Math.min(100, Math.round((p.step / (p.total - 1)) * 100)) : 0;
  const upd: Record<string, unknown> = { step: p.step, progress_pct: l.status === "COMPLETED" ? 100 : pct, last_seen_at: new Date().toISOString(), active_seconds: Number(l.active_seconds ?? 0) + Math.max(0, Math.min(600, p.activeDelta ?? 0)) };
  if (p.drafts) upd.drafts = p.drafts;
  if (p.videoPosition != null) upd.video_position = p.videoPosition;
  if (l.status === "OPEN" || l.status === "READY") upd.status = "IN_PROGRESS";
  await db.from("edu_lessons").update(upd).eq("id", lessonId);
  if (p.activeDelta) {
    const { data: s } = await db.from("edu_lesson_sessions").select("id,active_seconds").eq("lesson_id", lessonId).eq("status", "active").order("started_at", { ascending: false }).limit(1).maybeSingle();
    if (s) await db.from("edu_lesson_sessions").update({ last_beat_at: new Date().toISOString(), active_seconds: s.active_seconds + Math.min(600, p.activeDelta) }).eq("id", s.id);
  }
  return { progress: Number(upd.progress_pct) };
}

export async function lessonSession(userId: string, lessonId: string, action: "start" | "pause" | "resume" | "end" | "restart") {
  const db = await admin();
  const { data: l } = await db.from("edu_lessons").select("id,journey_id").eq("id", lessonId).eq("user_id", userId).single();
  if (!l) throw new Error("Aula não encontrada.");
  const now = new Date().toISOString();
  const { data: s } = await db.from("edu_lesson_sessions").select("id,pauses,status").eq("lesson_id", lessonId).in("status", ["active", "paused"]).order("started_at", { ascending: false }).limit(1).maybeSingle();
  if (action === "start" || action === "resume") {
    if (s) await db.from("edu_lesson_sessions").update({ status: "active", last_beat_at: now }).eq("id", s.id);
    else await db.from("edu_lesson_sessions").insert({ user_id: userId, lesson_id: lessonId, journey_id: l.journey_id });
    await db.from("edu_lessons").update({ paused_at: null, last_seen_at: now }).eq("id", lessonId);
    await emit(db, userId, l.journey_id, action === "start" ? "lesson_started" : "lesson_resumed", { lessonId });
  } else if (action === "pause") {
    if (s) await db.from("edu_lesson_sessions").update({ status: "paused", pauses: s.pauses + 1 }).eq("id", s.id);
    await db.from("edu_lessons").update({ paused_at: now }).eq("id", lessonId);
    await emit(db, userId, l.journey_id, "lesson_paused", { lessonId });
  } else if (action === "end") {
    if (s) await db.from("edu_lesson_sessions").update({ status: "ended", ended_at: now }).eq("id", s.id);
  } else {
    await db.from("edu_lessons").update({ step: 0, progress_pct: 0, drafts: {}, video_position: 0, status: "IN_PROGRESS" }).eq("id", lessonId);
    await emit(db, userId, l.journey_id, "lesson_restarted", { lessonId });
  }
  return { ok: true };
}

export async function videoEvent(userId: string, videoId: string, lessonId: string | null, action: "started" | "progress" | "completed", percent = 0, position = 0) {
  const db = await admin();
  const now = new Date().toISOString();
  const row: Record<string, unknown> = { user_id: userId, video_id: videoId, lesson_id: lessonId, percent: action === "completed" ? 100 : Math.min(100, percent), position_seconds: position, updated_at: now, status: action === "completed" ? "completed" : "watching" };
  if (action === "started") row.started_at = now;
  if (action === "completed") row.completed_at = now;
  const { error } = await db.from("edu_video_progress").upsert(row, { onConflict: "user_id,video_id" });
  if (error) throw new Error(error.message);
  if (action !== "progress") await emit(db, userId, null, `video_${action}`, { videoId, lessonId });
  return { ok: true };
}

/** Vídeos relevantes para a aula: busca no motor existente se ainda não houver. */
export async function lessonVideos(userId: string, lessonId: string) {
  const db = await admin();
  const { data: l } = await db.from("edu_lessons").select("id,journey_id,node_id").eq("id", lessonId).eq("user_id", userId).single();
  let { data: vids } = await db.from("edu_videos").select("id,title,url,channel,editorial_role,sort_order").eq("node_id", l.node_id).order("sort_order").limit(2);
  if (!vids?.length) {
    const orch: any = await import("./orchestrator.server");
    if (typeof orch.findVideos === "function") { await orch.findVideos(userId, l.journey_id, l.node_id).catch(() => null); ({ data: vids } = await db.from("edu_videos").select("id,title,url,channel,editorial_role,sort_order").eq("node_id", l.node_id).order("sort_order").limit(2)); }
  }
  const ids = (vids ?? []).map((v: any) => v.id);
  const { data: prog } = ids.length ? await db.from("edu_video_progress").select("video_id,status,percent,position_seconds").eq("user_id", userId).in("video_id", ids) : { data: [] };
  const pm = new Map((prog ?? []).map((p: any) => [p.video_id, p]));
  return (vids ?? []).map((v: any) => ({ ...v, progress: pm.get(v.id) ?? null }));
}

export async function saveLessonFeedback(userId: string, lessonId: string, rating: number, comment?: string) {
  const db = await admin();
  const { data: lesson } = await db.from("edu_lessons").select("id,journey_id,status").eq("id", lessonId).eq("user_id", userId).maybeSingle();
  if (!lesson) throw new Error("Aula não encontrada.");
  if (lesson.status !== "COMPLETED") throw new Error("Conclua a aula antes de avaliá-la.");
  const { error } = await db.from("edu_lesson_feedback").upsert({ user_id: userId, journey_id: lesson.journey_id, lesson_id: lessonId, rating, comment: comment?.trim() || null, updated_at: new Date().toISOString() }, { onConflict: "user_id,lesson_id" });
  if (error) throw new Error(error.message);
  await emit(db, userId, lesson.journey_id, "lesson_feedback_saved", { lessonId, rating });
  return { ok: true };
}

export async function generateCourseCover(userId: string, journeyId: string) {
  const db = await admin();
  const { data: j } = await db.from("edu_journeys").select("id,goal,category,cover_path,cover_status,cover_version,cover_source_url").eq("id", journeyId).eq("user_id", userId).maybeSingle();
  if (!j) throw new Error("Curso não encontrado.");
  const { data: nodes } = await db.from("edu_curriculum_nodes").select("title,kind").eq("journey_id", journeyId).order("position").limit(8);
  const subjects = (nodes ?? []).filter((n: any) => n.kind === "subject").map((n: any) => n.title).slice(0, 4);
  const query = [j.goal, subjects[0], "educação estudo"].filter(Boolean).join(" ");
  await db.from("edu_journeys").update({ cover_status: "generating", cover_query: query, cover_error: null }).eq("id", journeyId);
  try {
    const key = process.env["PEXELS_API_KEY"];
    if (!key) throw new Error("A busca licenciada de capas não está configurada.");
    type LicensedPhoto = { imageUrl: string; pageUrl: string; author: string; source: string; license: string };
    let selected: LicensedPhoto | null = null;
    const search = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=12&orientation=landscape&size=large`, { headers: { Authorization: key } });
    if (search.ok) {
      const payload = await search.json() as { photos?: Array<{ width: number; height: number; url: string; photographer: string; src?: { large2x?: string; landscape?: string; large?: string } }> };
      const candidates = (payload.photos ?? []).filter((p) => p.width >= 1200 && p.width / Math.max(1, p.height) >= 1.35 && !!(p.src?.large2x || p.src?.landscape || p.src?.large));
      const previous = String(j.cover_source_url ?? "");
      const photo = candidates.find((p) => p.url !== previous) ?? candidates[0];
      const imageUrl = photo?.src?.large2x || photo?.src?.landscape || photo?.src?.large;
      if (photo && imageUrl) selected = { imageUrl, pageUrl: photo.url, author: photo.photographer, source: "Pexels", license: "Licença Pexels" };
    }
    if (!selected) {
      const fallbackQueries = [query, /guarda|polícia|segurança/i.test(query) ? "public security law enforcement" : `${String(j.goal ?? "education")} learning education`];
      for (const fallbackQuery of fallbackQueries) {
        const fallback = await fetch(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(fallbackQuery)}&page_size=20&mature=false&aspect_ratio=wide&size=large`, { headers: { "User-Agent": "NexoraEducation/1.0" } });
        if (!fallback.ok) continue;
        const payload = await fallback.json() as { results?: Array<{ url?: string; width?: number; height?: number; creator?: string; foreign_landing_url?: string; license?: string; license_version?: string }> };
        const candidates = (payload.results ?? []).filter((p) => !!p.url && /^https:\/\//.test(p.url) && Number(p.width ?? 0) >= 1200 && Number(p.width ?? 0) / Math.max(1, Number(p.height ?? 1)) >= 1.35);
        const previous = String(j.cover_source_url ?? "");
        const photo = candidates.find((p) => p.foreign_landing_url !== previous) ?? candidates[0];
        if (photo?.url) {
          selected = { imageUrl: photo.url, pageUrl: photo.foreign_landing_url || photo.url, author: photo.creator || "Autor informado na fonte", source: "Openverse", license: [photo.license?.toUpperCase(), photo.license_version].filter(Boolean).join(" ") || "Licença aberta" };
          break;
        }
      }
    }
    if (!selected) throw new Error("Não encontramos uma imagem horizontal licenciada e relevante para este curso.");
    const sourceUrl = selected.imageUrl;
    const image = await fetch(sourceUrl);
    if (!image.ok) throw new Error("Não foi possível baixar a imagem licenciada selecionada.");
    const contentType = image.headers.get("content-type")?.split(";")[0] ?? "image/jpeg";
    if (!contentType.startsWith("image/")) throw new Error("A fonte retornou um arquivo inválido.");
    const bytes = new Uint8Array(await image.arrayBuffer());
    if (bytes.byteLength < 40_000 || bytes.byteLength > 12_000_000) throw new Error("A imagem encontrada não atende à qualidade necessária.");
    const version = Number(j.cover_version ?? 1) + (j.cover_path ? 1 : 0);
    const path = `courses/${userId}/${journeyId}-v${version}.jpg`;
    const upload = await db.storage.from("ai-site-images").upload(path, bytes, { contentType, upsert: true });
    if (upload.error) throw new Error("Não foi possível salvar a capa.");
    await db.from("edu_journeys").update({ cover_path: path, cover_status: "ready", cover_error: null, cover_version: version, cover_source_url: selected.pageUrl, cover_source_name: selected.source, cover_author: selected.author, cover_license: selected.license, cover_query: query }).eq("id", journeyId);
    await emit(db, userId, journeyId, "course_cover_selected", { path, source: selected.source, author: selected.author, license: selected.license, query });
    return { ok: true, source: selected.source, author: selected.author };
  } catch (error) {
    const message = (error as Error).message || "Não foi possível buscar a capa licenciada.";
    await db.from("edu_journeys").update({ cover_status: "failed", cover_error: message }).eq("id", journeyId);
    throw new Error(message);
  }
}

/** Aula → apostila PDF / slides / prova, reaproveitando os motores existentes. */
export async function lessonToOutput(userId: string, lessonId: string, format: "pdf" | "slides" | "test" | "review" | "exercises" | "simulado") {
  const db = await admin();
  const { data: l } = await db.from("edu_lessons").select("id,journey_id,node_id,sections").eq("id", lessonId).eq("user_id", userId).single();
  const { data: node } = await db.from("edu_curriculum_nodes").select("id,title").eq("id", l.node_id).single();
  if (format === "test") {
    const orch = await import("./orchestrator.server");
    const r = await orch.createActivity(userId, l.journey_id, "exercise", node.id);
    await emit(db, userId, l.journey_id, "lesson_converted", { lessonId, format });
    return { kind: "test", journeyId: l.journey_id, ...r };
  }
  if (format === "slides") {
    const { data: jr } = await db.from("edu_journeys").select("goal").eq("id", l.journey_id).single();
    const { createPresentation } = await import("@/lib/slides/orchestrator.server");
    const result = await createPresentation(db as never, userId, `Crie uma apresentação didática sobre ${node.title}${jr?.goal ? ` para ${jr.goal}` : ""}. Use como base esta aula: ${JSON.stringify(l.sections)}`);
    await emit(db, userId, l.journey_id, "lesson_converted", { lessonId, format, presentationId: result.presentationId });
    return { kind: "slides", presentation: result };
  }
  const { createDocument } = await import("@/lib/documents/orchestrator.server");
  const { data: jr } = await db.from("edu_journeys").select("goal").eq("id", l.journey_id).single();
  const kind = format === "review" ? "revisao" : format === "exercises" ? "lista" : format === "simulado" ? "simulado" : "apostila";
  const label = format === "review" ? "material de revisão" : format === "exercises" ? "lista de exercícios" : format === "simulado" ? "simulado" : "apostila completa";
  const prompt = `Crie uma ${label} sobre ${node.title}${jr?.goal ? ` para ${jr.goal}` : ""}`;
  // Usa o conteúdo real da aula (explicações, exemplos, resumo) como fonte principal — não uma apostila genérica.
  const items = ((l.sections as { items?: { kind: string; title: string; text: string }[] } | null)?.items ?? []).map((i) => ({ kind: i.kind, title: i.title, text: i.text ?? "" }));
  const r = await createDocument(db as never, userId, prompt, null, {
    kind, topic: node.title, lesson: { title: node.title, items },
    sourceLesson: { lessonId, journeyId: l.journey_id, title: node.title },
  });
  await emit(db, userId, l.journey_id, "lesson_converted", { lessonId, format });
  return { kind: format, document: JSON.parse(JSON.stringify(r)) };
}

/* ───────── Adaptação pós-correção ───────── */
export async function afterEvaluation(userId: string, journeyId: string, attemptId: string, kind: string, percent: number) {
  const db = await admin();
  const { data: ans } = await db.from("edu_answers").select("question_id,points,verdict,error_type,error_evidence").eq("attempt_id", attemptId);
  const qIds = (ans ?? []).map((a: any) => a.question_id);
  if (!qIds.length) return;
  const { data: qs } = await db.from("edu_questions").select("id,node_id,topic").in("id", qIds);
  const byNode = new Map<string, { topic: string; pts: number; n: number; errors: Record<string, number>; evidence: unknown[] }>();
  for (const q of qs ?? []) {
    const a = (ans ?? []).find((x: any) => x.question_id === q.id) as { points?: number; error_type?: string | null; error_evidence?: Record<string, unknown> | null } | undefined;
    const cur = byNode.get(q.node_id) ?? { topic: q.topic, pts: 0, n: 0, errors: {} as Record<string, number>, evidence: [] as unknown[] };
    cur.pts += Number(a?.points ?? 0); cur.n++;
    if (a?.error_type) cur.errors[a.error_type] = (cur.errors[a.error_type] ?? 0) + 1;
    if (a?.error_evidence && Object.keys(a.error_evidence).length) cur.evidence.push(a.error_evidence);
    byNode.set(q.node_id, cur);
  }
  await emit(db, userId, journeyId, "answers_graded", { attemptId, percent, kind });
  await emit(db, userId, journeyId, "correct_answers_revealed", { attemptId });
  for (const [nodeId, v] of byNode) {
    const rate = v.n ? v.pts / v.n : 0;
    if (rate < 0.6) {
      const dominantError = Object.entries(v.errors).sort((a, b) => b[1] - a[1])[0]?.[0] as ErrorType | undefined;
      await db.from("edu_difficulties").upsert({ user_id: userId, journey_id: journeyId, node_id: nodeId, topic: v.topic, severity: Math.round((1 - rate) * 100) / 100, status: "open", evidence: { attemptId, rate, questions: v.n, errors: v.errors, examples: v.evidence.slice(0, 3), intervention: dominantError ? interventionFor(dominantError, null, v.topic) : null }, detected_at: new Date().toISOString(), resolved_at: null }, { onConflict: "journey_id,node_id" });
      const { data: exists } = await db.from("edu_reviews").select("id").eq("journey_id", journeyId).eq("node_id", nodeId).eq("status", "pending").maybeSingle();
      if (!exists) {
        const { data: src } = await db.from("edu_sources").select("excerpt").eq("node_id", nodeId).limit(1).maybeSingle();
        const summary = (src?.excerpt ?? "").split(/(?<=[.!?])\s/).slice(0, 2).join(" ") || null;
        const due = addDays(today(), 1);
        await db.from("edu_reviews").insert({ user_id: userId, journey_id: journeyId, node_id: nodeId, title: `Revisão: ${v.topic}`, reason: `Aproveitamento de ${Math.round(rate * 100)}% em ${v.n} questão(ões).`, summary, due_date: due, attempt_id: attemptId });
        await db.from("edu_plan_items").insert({ user_id: userId, journey_id: journeyId, node_id: nodeId, day: due, kind: "review", title: `Revisar ${v.topic}`, minutes: 20, status: "pending" }).then(() => null, () => null);
        await emit(db, userId, journeyId, "review_created", { nodeId, topic: v.topic });
      }
      await db.from("edu_plan_items").update({ state: "needs_reinforcement" }).eq("user_id", userId).eq("journey_id", journeyId).eq("node_id", nodeId).neq("status", "done");
      await emit(db, userId, journeyId, "learning_difficulty_detected", { nodeId, topic: v.topic, rate, errors: v.errors });
    } else if (rate >= 0.85) {
      await db.from("edu_difficulties").update({ status: "resolved", resolved_at: new Date().toISOString() }).eq("journey_id", journeyId).eq("node_id", nodeId).eq("status", "open");
      // Domínio demonstrado: não insistir — exercícios pendentes do assunto viram concluídos e o reforço sai.
      await db.from("edu_plan_items").update({ status: "done", state: "completed", completed_at: new Date().toISOString() }).eq("user_id", userId).eq("journey_id", journeyId).eq("node_id", nodeId).eq("kind", "exercise").neq("status", "done");
      await db.from("edu_plan_items").update({ state: "not_started" }).eq("user_id", userId).eq("journey_id", journeyId).eq("node_id", nodeId).eq("state", "needs_reinforcement");
    }
  }
  await emit(db, userId, journeyId, "performance_updated", { percent });
}

export async function completeReview(userId: string, reviewId: string) {
  const db = await admin();
  const { data: r } = await db.from("edu_reviews").select("id,journey_id,node_id,title,review_count").eq("id", reviewId).eq("user_id", userId).maybeSingle();
  if (!r) throw new Error("Revisão não encontrada.");
  const now = new Date().toISOString();
  const { error } = await db.from("edu_reviews").update({ status: "done", completed_at: now, review_count: Number(r.review_count ?? 0) + 1 }).eq("id", reviewId).eq("user_id", userId);
  if (error) throw new Error(error.message);
  if (r.node_id) {
    await db.from("edu_plan_items").update({ status: "done", state: "completed", completed_at: now }).eq("user_id", userId).eq("journey_id", r.journey_id).eq("node_id", r.node_id).eq("kind", "review").lte("day", today()).neq("status", "done");
    // Próxima revisão espaçada a partir do domínio atual do assunto.
    const { data: m } = await db.from("edu_mastery").select("interval_days,mastery").eq("journey_id", r.journey_id).eq("node_id", r.node_id).maybeSingle();
    const interval = Math.max(2, Math.min(30, Math.round(Number(m?.interval_days ?? 1) * 2 + (Number(r.review_count ?? 0) + 1))));
    const due = addDays(today(), interval);
    await db.from("edu_mastery").update({ last_studied_at: now, next_review_at: due, interval_days: interval }).eq("journey_id", r.journey_id).eq("node_id", r.node_id).eq("user_id", userId);
    await db.from("edu_reviews").insert({ user_id: userId, journey_id: r.journey_id, node_id: r.node_id, title: r.title, reason: `Revisão espaçada (${Number(r.review_count ?? 0) + 1}ª concluída).`, due_date: due, review_count: Number(r.review_count ?? 0) + 1 });
  }
  await emit(db, userId, r.journey_id, "review_completed", { reviewId });
  return { ok: true };
}

/* ───────── Central de Aprendizagem ───────── */
export async function setItemState(userId: string, itemId: string, state: string) {
  const db = await admin();
  const done = state === "completed";
  const { data, error } = await db.from("edu_plan_items").update({ state, ...(done ? { status: "done", completed_at: new Date().toISOString() } : {}) }).eq("id", itemId).eq("user_id", userId).select("journey_id").maybeSingle();
  if (error || !data) throw new Error("Não foi possível atualizar a atividade.");
  await emit(db, userId, data.journey_id, `plan_item_${state}`, { itemId });
  return { ok: true };
}

export async function centralView(userId: string, journeyId?: string | null) {
  const C = await import("./central");
  const db = await admin();
  const t = today();
  const { data: js } = await db.from("edu_journeys").select("id,goal,category,description,plan_status,start_date,end_date,duration_days,minutes_per_day,study_minutes,state,prep_type,area,updated_at,cover_path,cover_status,cover_error,cover_source_url,cover_source_name,cover_author,cover_license,cover_query").eq("user_id", userId).neq("plan_status", "arquivado").order("updated_at", { ascending: false }).limit(20);
  const journeys = js ?? [];
  const j = journeys.find((x: any) => x.id === journeyId) ?? journeys.find((x: any) => x.plan_status === "ativo") ?? journeys[0];
  const planIds = journeys.map((x: any) => x.id);
  const [{ data: allItems }, { data: allLessons }, { data: allNodes }, { data: allAssessments }] = planIds.length ? await Promise.all([
    db.from("edu_plan_items").select("id,journey_id,node_id,kind,title,status,state,day").eq("user_id", userId).in("journey_id", planIds).order("day"),
    db.from("edu_lessons").select("id,journey_id,node_id,status,progress_pct,step,updated_at:last_seen_at").eq("user_id", userId).in("journey_id", planIds).order("last_seen_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }),
    db.from("edu_curriculum_nodes").select("id,journey_id,title,kind,parent_id").in("journey_id", planIds),
    db.from("edu_assessments").select("id,journey_id,node_id,title,kind").eq("user_id", userId).in("journey_id", planIds),
  ]) : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];
  const assessmentIds = (allAssessments ?? []).map((a: any) => a.id);
  const { data: allAttempts } = assessmentIds.length ? await db.from("edu_attempts").select("id,assessment_id,status,started_at").eq("user_id", userId).in("assessment_id", assessmentIds).eq("status", "IN_PROGRESS").order("started_at", { ascending: false }) : { data: [] };
  const allNodeMap = new Map((allNodes ?? []).map((n: any) => [n.id, n]));
  const plans = await mapWithConcurrency(journeys as any[], 6, async (x: any) => {
    const its = (allItems ?? []).filter((i: any) => i.journey_id === x.id), complete = its.filter((i: any) => i.status === "done").length;
    const open = (allLessons ?? []).find((l: any) => l.journey_id === x.id && l.status !== "COMPLETED");
    const assessment = (allAssessments ?? []).find((a: any) => a.journey_id === x.id && (allAttempts ?? []).some((attempt: any) => attempt.assessment_id === a.id));
    const attempt = (allAttempts ?? []).find((a: any) => a.assessment_id === assessment?.id);
    const pending = its.find((i: any) => i.status !== "done" && i.state !== "blocked");
    const nextTitle = attempt ? assessment?.title ?? "Exercício em andamento" : open ? (allNodeMap.get(open.node_id) as any)?.title ?? "Aula em andamento" : pending?.title ?? null;
    const nextDiscipline = (() => { let n: any = allNodeMap.get(assessment?.node_id ?? open?.node_id ?? pending?.node_id); while (n?.parent_id && n.kind !== "subject") n = allNodeMap.get(n.parent_id); return n?.title ?? x.area ?? x.category ?? "Curso"; })();
    const signed = x.cover_path ? await db.storage.from("ai-site-images").createSignedUrl(x.cover_path, 3600) : { data: null };
    return { id: x.id, goal: x.goal, description: x.description, status: x.plan_status, prep: C.PREP_LABEL[C.prepTypeFor(x.goal, x.category)], area: x.area ?? x.category ?? nextDiscipline, days: x.duration_days, total: its.length, done: complete, progress: its.length ? Math.round(complete / its.length * 100) : 0, nextTitle, nextKind: attempt ? assessment?.kind : open ? "lesson" : pending?.kind ?? null, openLessonId: open?.id ?? null, openAttemptId: attempt?.id ?? null, lastPosition: attempt ? `${nextDiscipline} · ${nextTitle}` : open ? `${nextDiscipline} · ${nextTitle} · etapa ${Number(open.step ?? 0) + 1}` : nextTitle, coverUrl: signed.data?.signedUrl ?? null, coverStatus: x.cover_status, coverError: x.cover_error, coverSourceUrl: x.cover_source_url, coverSourceName: x.cover_source_name, coverAuthor: x.cover_author, coverLicense: x.cover_license, coverQuery: x.cover_query };
  });
  const allMinutes = journeys.reduce((s: number, x: any) => s + Number(x.study_minutes ?? 0), 0);
  const { data: evs } = await db.from("edu_events").select("created_at").eq("user_id", userId).gte("created_at", addDays(t, -60)).order("created_at", { ascending: false }).limit(500);
  const evDays = new Set((evs ?? []).map((e: any) => String(e.created_at).slice(0, 10)));
  let streak = 0; for (let d = evDays.has(t) ? t : addDays(t, -1); evDays.has(d); d = addDays(d, -1)) streak++;
  if (!j) return { empty: true as const, plans, streak, minutes: allMinutes };

  const [nodesR, itemsR, lessonsR, masteryR, reviewsR, qsR, docsR, attemptsR] = await readBatch([
    () => db.from("edu_curriculum_nodes").select("id,parent_id,kind,title,position,weight").eq("journey_id", j.id).order("position"),
    () => db.from("edu_plan_items").select("id,node_id,day,kind,title,minutes,status,state,completed_at").eq("user_id", userId).eq("journey_id", j.id).order("day").limit(400),
    () => db.from("edu_lessons").select("id,node_id,status,progress_pct,active_seconds,updated_at:last_seen_at,completed_at").eq("user_id", userId).eq("journey_id", j.id).order("last_seen_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(200),
    () => db.from("edu_mastery").select("node_id,mastery,attempts,correct,error_streak,last_studied_at,next_review_at").eq("user_id", userId).eq("journey_id", j.id),
    () => db.from("edu_reviews").select("id,node_id,title,due_date,status,review_count,completed_at").eq("user_id", userId).eq("journey_id", j.id).order("due_date").limit(200),
    () => db.from("edu_questions").select("id,node_id,difficulty").eq("user_id", userId).eq("journey_id", j.id).limit(2000),
    () => db.from("nexora_documents").select("id,title,kind,request,status,created_at").eq("user_id", userId).neq("status", "FAILED").order("created_at", { ascending: false }).limit(60),
    () => db.from("edu_attempts").select("id,assessment_id,status,percent,evaluated_at").eq("user_id", userId).order("started_at", { ascending: false }).limit(100),
  ]);
  const nodes = nodesR.data ?? [];
  const byId = new Map(nodes.map((n: any) => [n.id, n]));
  const subjectOf = (id?: string | null): any => { let n: any = id ? byId.get(id) : null; while (n?.parent_id && n.kind !== "subject") n = byId.get(n.parent_id) ?? null; return n; };
  const disc = (id?: string | null) => subjectOf(id)?.title ?? "";
  const topics = nodes.filter((n: any) => n.kind !== "subject");
  const items = (itemsR.data ?? []);
  const lessons = lessonsR.data ?? [];
  const openLessonNodes = new Set(lessons.filter((l: any) => l.status !== "COMPLETED").map((l: any) => l.node_id));
  const mastery = new Map((masteryR.data ?? []).map((m: any) => [m.node_id, m]));

  // Dificuldade média das questões respondidas por assunto
  const qDiff = new Map<string, { s: number; n: number }>();
  for (const q of qsR.data ?? []) { const c = qDiff.get(q.node_id) ?? { s: 0, n: 0 }; c.s += Number(q.difficulty ?? 2); c.n++; qDiff.set(q.node_id, c); }
  const topicStats = topics.map((n: any) => { const m: any = mastery.get(n.id) ?? {}; const d = qDiff.get(n.id); return { nodeId: n.id, title: n.title, discipline: disc(n.id) || n.title, answered: Number(m.attempts ?? 0), correct: Number(m.correct ?? 0), avgDifficulty: d ? d.s / d.n : 2, errorStreak: Number(m.error_streak ?? 0), daysSinceReview: m.last_studied_at ? Math.floor((Date.now() - Date.parse(m.last_studied_at)) / 864e5) : null }; });
  const cls = C.classifyTopics(topicStats);

  // Disciplinas com progresso real
  const subjects = nodes.filter((n: any) => n.kind === "subject");
  const discList = (subjects.length ? subjects : topics).map((s: any) => {
    const children = subjects.length ? topics.filter((t: any) => subjectOf(t.id)?.id === s.id) : [s];
    const ids = new Set(children.map((c: any) => c.id));
    const its = items.filter((i: any) => ids.has(i.node_id));
    const done = its.filter((i: any) => i.status === "done").length;
    const st = topicStats.filter((x: any) => ids.has(x.nodeId));
    const ans = st.reduce((a: number, b: any) => a + b.answered, 0), cor = st.reduce((a: number, b: any) => a + b.correct, 0);
    return { id: s.id, title: s.title, progress: its.length ? Math.round((done / its.length) * 100) : 0, topics: children.length, accuracy: ans ? Math.round((cor / ans) * 100) : null, answered: ans };
  });

  const withState = items.map((i: any) => ({ ...i, state: C.itemState(i, t, openLessonNodes.has(i.node_id)), discipline: disc(i.node_id) }));
  const done = withState.filter((i: any) => i.state === "completed").length;
  const studiedDays = new Set(items.filter((i: any) => i.status === "done").map((i: any) => String(i.completed_at ?? i.day).slice(0, 10))).size;
  const totalDays = j.duration_days ?? (new Set(items.map((i: any) => i.day)).size || null);
  const dueReviews = (reviewsR.data ?? []).filter((r: any) => r.status === "pending" && r.due_date <= t);
  const next = C.recommendNext({
    openLessons: lessons.filter((l: any) => l.status !== "COMPLETED").map((l: any) => ({ ...l, journey_id: j.id, progress_pct: Number(l.progress_pct ?? 0), title: (byId.get(l.node_id) as any)?.title ?? "Aula", discipline: disc(l.node_id) })),
    dueReviews: dueReviews.map((r: any) => ({ ...r, journey_id: j.id })),
    weak: cls.weak.map((w) => ({ ...w, journeyId: j.id })),
    items: withState.map((i: any) => ({ ...i, journey_id: j.id })),
    today: t,
  });

  // Cronograma completo do curso.
  const days = new Map<string, any[]>();
  for (const i of withState) { const a = days.get(i.day) ?? []; a.push(i); days.set(i.day, a); }
  const startDay = j.start_date ?? items[0]?.day ?? t;
  const schedule = [...days.entries()].map(([day, list]) => ({ day, n: Math.floor((Date.parse(day) - Date.parse(startDay)) / 864e5) + 1, items: list }));

  const answered = topicStats.reduce((a: number, b: any) => a + b.answered, 0), correct = topicStats.reduce((a: number, b: any) => a + b.correct, 0);
  const aIds = (attemptsR.data ?? []).map((a: any) => a.assessment_id);
  const { data: asm } = aIds.length ? await db.from("edu_assessments").select("id,title,kind,journey_id").in("id", aIds).eq("journey_id", j.id) : { data: [] };
  const aMap = new Map((asm ?? []).map((a: any) => [a.id, a]));
  const attempts = (attemptsR.data ?? []).filter((a: any) => aMap.has(a.assessment_id)).map((a: any) => ({ ...a, title: (aMap.get(a.assessment_id) as any).title, kind: (aMap.get(a.assessment_id) as any).kind }));
  const prep = C.prepTypeFor(j.goal, j.category);

  return {
    empty: false as const, plans, streak, minutes: allMinutes,
    plan: { id: j.id, goal: j.goal, description: j.description, prep: C.PREP_LABEL[prep], status: j.plan_status, endDate: j.end_date, minutesPerDay: j.minutes_per_day, progress: items.length ? Math.round((done / items.length) * 100) : 0, studiedDays, totalDays, pending: withState.filter((i: any) => i.state !== "completed").length, done, coverUrl: plans.find((x: any) => x.id === j.id)?.coverUrl ?? null, coverStatus: j.cover_status, coverSourceUrl: j.cover_source_url, coverSourceName: j.cover_source_name, coverAuthor: j.cover_author, coverLicense: j.cover_license, suggestedDisciplines: subjects.length ? [] : C.disciplinesForGoal(j.goal, j.category) },
    next,
    today: withState.filter((i: any) => i.day === t || (i.day < t && i.state !== "completed")).slice(0, 12),
    todayReviews: dueReviews.slice(0, 5),
    schedule,
    disciplines: discList,
    materials: {
      lessons: lessons.map((l: any) => ({ id: l.id, title: (byId.get(l.node_id) as any)?.title ?? "Aula", discipline: disc(l.node_id), status: l.status, progress: Math.round(Number(l.progress_pct ?? 0)) })).slice(0, 30),
      exercises: attempts.filter((a: any) => a.kind !== "simulation" && a.kind !== "diagnostic").slice(0, 30),
      simulations: attempts.filter((a: any) => a.kind === "simulation").slice(0, 20),
      reviews: (reviewsR.data ?? []).slice(0, 30).map((r: any) => ({ ...r, discipline: disc(r.node_id) })),
      documents: ((docsR as any).data ?? []).filter((d: any) => { const txt = `${d.title ?? ""} ${d.request ?? ""}`.toLowerCase(); return nodes.some((n: any) => n.title && n.title.length > 3 && txt.includes(String(n.title).toLowerCase())); }).slice(0, 20).map((d: any) => ({ id: d.id, title: d.title, kind: d.kind, created_at: d.created_at })),
    },
    performance: {
      accuracy: answered ? Math.round((correct / answered) * 100) : null, answered, correct,
      activitiesDone: done, lessonsDone: lessons.filter((l: any) => l.status === "COMPLETED").length,
      reviewsDone: (reviewsR.data ?? []).filter((r: any) => r.status === "done").length,
      weak: cls.weak.slice(0, 6).map((w) => ({ nodeId: w.nodeId, title: w.title, discipline: w.discipline, rate: Math.round((w.correct / w.answered) * 100), answered: w.answered })),
      strong: cls.strong.slice(0, 6).map((w) => ({ nodeId: w.nodeId, title: w.title, discipline: w.discipline, rate: Math.round(w.rate * 100), answered: w.answered })),
      insufficient: cls.insufficient.length,
      evolution: attempts.filter((a: any) => a.status === "EVALUATED").slice(0, 10).reverse().map((a: any) => ({ date: String(a.evaluated_at ?? "").slice(0, 10), percent: Math.round(Number(a.percent ?? 0)) })),
    },
  };
}

/** Resumo compacto do contexto educacional para o Assistente (memória educacional real). */
export async function educationSummary(userId: string) {
  const v: any = await centralView(userId);
  if (v.empty) return null;
  return { objetivo: v.plan.goal, preparacao: v.plan.prep, progresso: v.plan.progress, pendentes: v.plan.pending, proxima: v.next ? `${v.next.title}${v.next.subtitle ? ` (${v.next.subtitle})` : ""}` : null, reforco: v.performance.weak.map((w: any) => w.title), dominados: v.performance.strong.map((w: any) => w.title), acerto: v.performance.accuracy, disciplinas: v.disciplines.map((d: any) => `${d.title} ${d.progress}%`) };
}

/* ───────── Vídeos essenciais do curso (mínimo 4, YouTube reais) ───────── */
export async function courseVideos(userId: string, journeyId: string) {
  const db = await admin();
  const { data: j } = await db.from("edu_journeys").select("id,goal,category").eq("id", journeyId).eq("user_id", userId).maybeSingle();
  if (!j) throw new Error("Curso não encontrado.");
  const load = async () => (await db.from("edu_videos").select("id,title,url,channel,editorial_role,node_id,sort_order").eq("journey_id", journeyId).order("sort_order").limit(60)).data ?? [];
  let vids: any[] = await load();
  const uniq = () => { const seen = new Set<string>(); return vids.filter((v: any) => !seen.has(v.url) && seen.add(v.url)); };
  if (uniq().length < 4) {
    const { data: nodes } = await db.from("edu_curriculum_nodes").select("title,kind").eq("journey_id", journeyId).order("position").limit(40);
    const subjects = (nodes ?? []).filter((n: any) => n.kind === "subject").map((n: any) => n.title);
    const topics = (nodes ?? []).filter((n: any) => n.kind === "topic").map((n: any) => n.title);
    const queries = [...subjects.slice(0, 6), ...topics.slice(0, 4)].map((t) => `${t} ${j.category === "concurso" ? "concurso" : ""} ${j.goal ?? ""}`.trim());
    if (!queries.length) queries.push(String(j.goal ?? "aula"));
    const { findVideos } = await import("@/lib/assistant/videos.server");
    const have = new Set(uniq().map((v: any) => v.url));
    let order = 100;
    for (const q of queries) {
      if (have.size >= 6) break;
      const hits = await findVideos(q, 3).catch(() => []);
      const fresh = hits.filter((h) => !have.has(h.url)).slice(0, 2);
      if (!fresh.length) continue;
      await db.from("edu_videos").insert(fresh.map((h) => ({ journey_id: journeyId, user_id: userId, node_id: null, title: h.title, url: h.url, channel: h.channel ?? null, editorial_role: "curso", sort_order: order++ })));
      fresh.forEach((h) => have.add(h.url));
    }
    vids = await load();
  }
  return uniq().slice(0, 8);
}

/* ───────── Materiais prontos do curso: apostila, mapa mental, slides ───────── */
const COURSE_MATERIALS = [
  { role: "pdf", label: "Apostila PDF", kind: "apostila", prompt: "Crie uma apostila completa" },
  { role: "mapa", label: "Mapa mental", kind: "revisao", prompt: "Crie um mapa mental de revisão" },
  { role: "slides", label: "Slides", kind: "apostila", prompt: "Crie uma apresentação em slides" },
] as const;
export async function courseMaterials(userId: string, journeyId: string) {
  const db = await admin();
  const { data: j } = await db.from("edu_journeys").select("id,goal").eq("id", journeyId).eq("user_id", userId).maybeSingle();
  if (!j) throw new Error("Curso não encontrado.");
  const { createDocument, runJobStep } = await import("@/lib/documents/orchestrator.server");
  const { data: nodes } = await db.from("edu_curriculum_nodes").select("title,kind").eq("journey_id", journeyId).eq("kind", "subject").order("position").limit(8);
  const subjects = (nodes ?? []).map((n: any) => n.title).join(", ");
  const out: { role: string; label: string; documentId: string | null; status: string; progress: number }[] = [];
  const deadline = Date.now() + 20_000;
  for (const m of COURSE_MATERIALS) {
    const tag = `course:${journeyId}:${m.role}`;
    let { data: doc } = await db.from("nexora_documents").select("id,status").eq("user_id", userId).eq("spec->sourceLesson->>lessonId", tag).neq("status", "FAILED").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!doc) {
      const r = await createDocument(db as never, userId, `${m.prompt} do curso ${j.goal}${subjects ? ` com as matérias ${subjects}` : ""}`, null, { kind: m.kind as never, topic: String(j.goal), sourceLesson: { lessonId: tag, journeyId, title: String(j.goal) }, included: true });
      doc = { id: r.documentId, status: "QUEUED" };
    }
    const { data: job } = await db.from("nexora_document_jobs").select("id,state,progress").eq("document_id", doc.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    let state = String(job?.state ?? doc.status), progress = Number(job?.progress ?? 0);
    while (job && state !== "COMPLETED" && state !== "FAILED" && Date.now() < deadline) {
      const r: any = await runJobStep(db as never, job.id).catch(() => null);
      if (!r || String(r.state) === state && Number(r.progress) === progress) break;
      state = String(r.state); progress = Number(r.progress ?? 0);
    }
    out.push({ role: m.role, label: m.label, documentId: doc.id, status: state === "COMPLETED" ? "ready" : state === "FAILED" ? "failed" : "preparing", progress });
  }
  return out;
}
