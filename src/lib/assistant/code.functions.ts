import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CODE_MAX_ATTEMPTS, decideCodeRoute, REPAIR_REASONS } from "./code/route";
import { writeScript } from "./code/generate.server";

/** Decide texto × código e escreve (ou corrige) o script. Recebe só a estrutura dos dados, nunca as linhas. */
export const planAssistantCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    message: z.string().trim().min(1).max(4000),
    schema: z.string().max(6000),
    attempt: z.number().int().min(0).max(CODE_MAX_ATTEMPTS - 1),
    previousCode: z.string().max(12000).optional(),
    previousError: z.enum(REPAIR_REASONS).optional(),
  }).strict().parse(d))
  .handler(async ({ data, context }) => {
    const hasData = data.schema.includes('"rows":');
    if (data.attempt === 0 && !decideCodeRoute(data.message, hasData).useCode) return { route: "text" as const };
    // Mesmo limite de pedidos do chat: cada tentativa é uma chamada de IA.
    const { consumeRateLimit, rateSubject } = await import("@/lib/security/rate-limit.server");
    if (!(await consumeRateLimit("ai:chat", rateSubject(context.userId))).allowed) return { route: "unavailable" as const };
    const code = await writeScript({
      message: data.message, schema: data.schema,
      ...(data.attempt > 0 && data.previousCode && data.previousError ? { previousCode: data.previousCode, previousError: data.previousError } : {}),
    });
    if (code === null) return { route: "unavailable" as const };
    return code ? { route: "code" as const, code } : { route: "text" as const };
  });
