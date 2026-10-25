import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const S = () => import("./concursos.server");
const J = <T,>(v: T) => JSON.parse(JSON.stringify(v)) as T;
const slug = z.string().min(2).max(80).regex(/^[a-z0-9-]+$/);

export const concursosCentral = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => J(await (await S()).central(context.userId)));
export const concursosCourse = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ slug }).parse(i))
  .handler(async ({ data, context }) => J(await (await S()).course(context.userId, data.slug)));
export const concursosSelect = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ slug }).parse(i))
  .handler(async ({ data, context }) => (await S()).selectCourse(context.userId, data.slug));
export const concursosSession = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ courseSlug: slug, mode: z.enum(["practice", "errors", "review", "simulado", "paper"]), subject: slug.nullish(), topic: z.string().max(160).nullish(), count: z.number().int().min(1).max(120), difficulty: z.number().int().min(1).max(3).nullish(), paperId: z.string().uuid().nullish() }).parse(i))
  .handler(async ({ data, context }) => J(await (await S()).startSession(context.userId, data)));
export const concursosAnswer = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ questionId: z.string().uuid(), chosen: z.string().regex(/^[A-E]$/), timeMs: z.number().int().min(0), simulationId: z.string().uuid().nullish(), courseSlug: slug.nullish() }).parse(i))
  .handler(async ({ data, context }) => (await S()).answer(context.userId, data));
export const concursosFinish = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => J(await (await S()).finishSimulation(context.userId, data.id)));
export const concursosPlan = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ courseSlug: slug, hoursPerDay: z.number().min(0.5).max(12), days: z.array(z.number().int().min(0).max(6)).min(1).max(7), examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(), level: z.string().max(40).nullish() }).parse(i))
  .handler(async ({ data, context }) => J(await (await S()).savePlan(context.userId, data)));
export const concursosTrail = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ slug, days: z.union([z.literal(30), z.literal(60), z.literal(120), z.literal(180)]).optional() }).parse(i))
  .handler(async ({ data, context }) => (await S()).startTrail(context.userId, data.slug, data.days));
export const concursosEdital = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ text: z.string().min(20).max(60000) }).parse(i))
  .handler(async ({ data }) => (await S()).edital(data.text));
export const concursosTutor = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ courseSlug: slug, action: z.enum(["analisar", "estudar", "explicar", "plano", "perguntar"]), questionId: z.string().uuid().nullish(), question: z.string().max(1000).nullish() }).parse(i))
  .handler(async ({ data, context }) => (await S()).tutor(context.userId, data));
export const concursosFlags = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ resolveId: z.string().uuid().nullish() }).parse(i))
  .handler(async ({ data, context }) => {
    const [a, o] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" }),
    ]);
    return J(await (await S()).flags(context.userId, !!a.data || !!o.data, data.resolveId));
  });
