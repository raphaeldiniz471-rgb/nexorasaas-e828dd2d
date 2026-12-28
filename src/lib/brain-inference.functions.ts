/**
 * NEXORA 6.0 — Server function pública para inferência por cérebros.
 * Ponto de entrada único; nenhum caller precisa saber quais cérebros participam.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const runBrainInference = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { task: string; meta?: Record<string, unknown> }) => {
    if (!input?.task || typeof input.task !== "string" || input.task.length < 2) {
      throw new Error("task is required");
    }
    if (input.task.length > 8000) throw new Error("task too long");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { brainInfer } = await import("@/lib/brain-inference-engine.server");
    return brainInfer({ task: data.task, userId: context.userId, meta: data.meta });
  });
