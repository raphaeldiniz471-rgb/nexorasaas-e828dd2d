import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const uuid = z.string().uuid();
const O = () => import("./orchestrator.server");

export const eduStart = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ message: z.string().min(3).max(500) }).parse(i))
  .handler(async ({ data, context }) => (await O()).startJourney(context.userId, data.message));

export const eduList = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("edu_journeys").select("id,goal,category,state,updated_at,study_minutes").order("updated_at", { ascending: false });
    return data ?? [];
  });

export const eduDashboard = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid }).parse(i))
  .handler(async ({ data, context }) => JSON.parse(JSON.stringify(await (await O()).dashboard(context.userId, data.journeyId))));

export const eduDiagnose = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid, difficulties: z.record(z.string(), z.number()), minutesPerDay: z.number().int().min(15).max(600).optional(), examDate: z.string().nullable().optional() }).parse(i))
  .handler(async ({ data, context }) => (await O()).startDiagnosis(context.userId, data.journeyId, data.difficulties, { minutesPerDay: data.minutesPerDay, examDate: data.examDate ?? null }));

export const eduAttempt = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ attemptId: uuid }).parse(i))
  .handler(async ({ data, context }) => JSON.parse(JSON.stringify(await (await O()).attemptView(context.userId, data.attemptId))));

export const eduRetake = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ assessmentId: uuid }).parse(i))
  .handler(async ({ data, context }) => (await O()).startAttempt(context.userId, data.assessmentId));

export const eduAnswer = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ attemptId: uuid, questionId: uuid, answer: z.string().max(8000), practice: z.boolean().default(false) }).parse(i))
  .handler(async ({ data, context }) => (await O()).answerQuestion(context.userId, data.attemptId, data.questionId, data.answer, data.practice));

export const eduSubmit = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ attemptId: uuid }).parse(i))
  .handler(async ({ data, context }) => (await O()).submitAttempt(context.userId, data.attemptId));

export const eduOpenLesson = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid, nodeId: uuid.optional() }).parse(i))
  .handler(async ({ data, context }) => (await O()).openLesson(context.userId, data.journeyId, data.nodeId));

export const eduLesson = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ lessonId: uuid }).parse(i))
  .handler(async ({ data, context }) => JSON.parse(JSON.stringify(await (await O()).lessonView(context.userId, data.lessonId))));

export const eduCompleteLesson = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ lessonId: uuid, minutes: z.number().int().min(1).max(240) }).parse(i))
  .handler(async ({ data, context }) => (await O()).completeLesson(context.userId, data.lessonId, data.minutes));

export const eduActivity = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid, kind: z.enum(["exercise", "review", "simulation", "work"]), nodeId: uuid.optional() }).parse(i))
  .handler(async ({ data, context }) => (await O()).createActivity(context.userId, data.journeyId, data.kind, data.nodeId));

export const eduSetDomain = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid, nodeId: uuid, confidence: z.enum(["strong", "learning", "difficulty"]) }).parse(i))
  .handler(async ({ data, context }) => (await O()).setDomainConfidence(context.userId, data.journeyId, data.nodeId, data.confidence));

export const eduWorkbook = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ topic: z.string().min(2).max(200) }).parse(i))
  .handler(async ({ data, context }) => {
    const { createDocument } = await import("@/lib/documents/orchestrator.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return createDocument(supabaseAdmin as never, context.userId, `Crie uma apostila completa sobre ${data.topic}`, null);
  });

/* ───────── Aulas ───────── */
const A = () => import("./aulas.server");
const J = <T,>(v: T) => JSON.parse(JSON.stringify(v)) as T;

export const aulasToday = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => J(await (await A()).todayView(context.userId)));
export const aulasOverview = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => J(await (await A()).overview(context.userId)));
export const aulasCreatePlan = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ message: z.string().min(3).max(500) }).parse(i))
  .handler(async ({ data, context }) => J(await (await A()).createLearningPlan(context.userId, data.message)));
export const aulasPlanStatus = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid, status: z.enum(["ativo", "pausado", "concluido", "arquivado"]) }).parse(i))
  .handler(async ({ data, context }) => (await A()).setPlanStatus(context.userId, data.journeyId, data.status));
export const aulasSchedule = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid, minutesPerDay: z.number().int().min(10).max(600).nullable(), endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable() }).parse(i))
  .handler(async ({ data, context }) => (await A()).changeSchedule(context.userId, data.journeyId, data.minutesPerDay, data.endDate));
export const aulasOpenLesson = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid, nodeId: uuid.optional() }).parse(i))
  .handler(async ({ data, context }) => {
    const a = await A();
    const { OPERATION } = await import("@/lib/credit-engine/policy");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = (supabaseAdmin as any).from("edu_lessons").select("id").eq("user_id", context.userId).eq("journey_id", data.journeyId).neq("status", "COMPLETED");
    if (data.nodeId) q = q.eq("node_id", data.nodeId);
    const { data: open } = await q.limit(1).maybeSingle();
    if (open) return { lessonId: open.id as string };
    return a.charged(context.userId, OPERATION.EDU_LESSON, `${data.journeyId}:${data.nodeId ?? "next"}:${new Date().toISOString().slice(0, 16)}`, async () => (await O()).openLesson(context.userId, data.journeyId, data.nodeId) as any);
  });
export const aulasActivity = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid, kind: z.enum(["exercise", "review", "simulation", "work"]), nodeId: uuid.optional() }).parse(i))
  .handler(async ({ data, context }) => {
    const { OPERATION } = await import("@/lib/credit-engine/policy");
    const op = data.kind === "simulation" ? OPERATION.EDU_SIMULATION : OPERATION.EDU_EXERCISE;
    return (await A()).charged(context.userId, op, `${data.journeyId}:${data.kind}:${data.nodeId ?? ""}:${new Date().toISOString().slice(0, 16)}`, async () => (await O()).createActivity(context.userId, data.journeyId, data.kind, data.nodeId) as any);
  });
export const aulasProgress = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ lessonId: uuid, step: z.number().int().min(0).max(200), total: z.number().int().min(1).max(200), drafts: z.record(z.string().max(5000)).optional(), videoPosition: z.number().min(0).optional(), activeDelta: z.number().int().min(0).max(600).optional() }).parse(i))
  .handler(async ({ data, context }) => (await A()).saveLessonProgress(context.userId, data.lessonId, data));
export const aulasSession = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ lessonId: uuid, action: z.enum(["start", "pause", "resume", "end", "restart"]) }).parse(i))
  .handler(async ({ data, context }) => (await A()).lessonSession(context.userId, data.lessonId, data.action));
export const aulasVideos = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ lessonId: uuid }).parse(i))
  .handler(async ({ data, context }) => J(await (await A()).lessonVideos(context.userId, data.lessonId)));
export const aulasVideoEvent = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ videoId: uuid, lessonId: uuid.nullable(), action: z.enum(["started", "progress", "completed"]), percent: z.number().min(0).max(100).optional(), position: z.number().min(0).optional() }).parse(i))
  .handler(async ({ data, context }) => (await A()).videoEvent(context.userId, data.videoId, data.lessonId, data.action, data.percent, data.position));
export const aulasConvert = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ lessonId: uuid, format: z.enum(["pdf", "slides", "test", "review", "exercises", "simulado"]) }).parse(i))
  .handler(async ({ data, context }) => J(await (await A()).lessonToOutput(context.userId, data.lessonId, data.format)));
export const aulasCompleteReview = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ reviewId: uuid }).parse(i))
  .handler(async ({ data, context }) => (await A()).completeReview(context.userId, data.reviewId));
export const aulasCourseVideos = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid }).parse(i))
  .handler(async ({ data, context }) => J(await (await A()).courseVideos(context.userId, data.journeyId)));
export const aulasCourseMaterials = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid }).parse(i))
  .handler(async ({ data, context }) => J(await (await A()).courseMaterials(context.userId, data.journeyId)));
export const aulasPrepareNext = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid }).parse(i))
  .handler(async ({ data, context }) => (await O()).prepareNextLessons(context.userId, data.journeyId, 2));

export const aulasCentral = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid.nullable().optional() }).parse(i ?? {}))
  .handler(async ({ data, context }) => J(await (await A()).centralView(context.userId, data.journeyId ?? null)));
export const aulasItemState = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ itemId: uuid, state: z.enum(["not_started", "in_progress", "completed", "review", "needs_reinforcement", "recommended", "overdue", "blocked"]) }).parse(i))
  .handler(async ({ data, context }) => (await A()).setItemState(context.userId, data.itemId, data.state));
export const aulasCourseCover = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ journeyId: uuid }).parse(i))
  .handler(async ({ data, context }) => J(await (await A()).generateCourseCover(context.userId, data.journeyId)));
export const aulasLessonFeedback = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ lessonId: uuid, rating: z.number().int().min(0).max(5), comment: z.string().max(1000).optional() }).parse(i))
  .handler(async ({ data, context }) => (await A()).saveLessonFeedback(context.userId, data.lessonId, data.rating, data.comment));
