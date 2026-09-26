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

export const eduWorkbook = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ topic: z.string().min(2).max(200) }).parse(i))
  .handler(async ({ data, context }) => {
    const { createDocument } = await import("@/lib/documents/orchestrator.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return createDocument(supabaseAdmin as never, context.userId, `Crie uma apostila completa sobre ${data.topic}`, null);
  });
