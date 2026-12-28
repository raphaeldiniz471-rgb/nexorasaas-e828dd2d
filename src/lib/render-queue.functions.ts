import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { planRenderJob } from "./render-pipeline.server";
import { driveJob } from "./creative-driver.server";

/**
 * Fila do Criador de Criativos — 100% nativa Nexora.
 * O cérebro monta o RenderSpec, enfileira e o Nexora Native Render Engine
 * executa a geração (imagem/vídeo + vozes) dentro da própria infraestrutura,
 * avançando estado a cada tick de `tickRenderJob`.
 */


const EnqueueSchema = z.object({
  prompt: z.string().min(3).max(2000),
  mode: z.enum(["video", "photo"]).optional(),
  aspect: z.enum(["9:16", "16:9", "1:1", "4:5"]).optional(),
  duration: z.number().int().min(5).max(60).optional(),
  voice: z.string().max(30).optional(),
  niche: z.string().max(120).optional(),
  cta: z.string().max(120).optional(),
  scenes: z.number().int().min(2).max(8).optional(),
  quality: z.enum(["HD", "FullHD", "2K", "4K", "8K"]).optional(),
  platform: z.string().max(120).optional(),
  audience: z.string().max(200).optional(),
  offer: z.string().max(200).optional(),
  style: z.string().max(200).optional(),
});

export const enqueueRenderJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => EnqueueSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;

    const { data: roles } = await supabase
      .from("user_roles").select("role").eq("user_id", userId);
    const unlimited =
      (roles ?? []).some((r) => r.role === "admin" || r.role === "owner") ||
      String(claims?.email ?? "").toLowerCase() === "raphaeldiniz471@gmail.com";

    const mode = data.mode ?? "video";
    // CREDIT ENGINE CENTRAL — operação assíncrona: reserva agora, confirma ao enfileirar.
    const { OPERATION } = await import("@/lib/credit-engine/policy");
    const { reserveCredits, confirmCredits, releaseCredits, buildIdempotencyKey } = await import(
      "@/lib/credit-engine/engine.server"
    );
    const queueReservation = await reserveCredits({
      userId,
      operation: mode === "photo" ? OPERATION.VISUAL_SIMPLE : OPERATION.COMPONENT,
      idempotencyKey: buildIdempotencyKey(["render-queue", userId, mode, Date.now()]),
      correlationId: `render-queue:${userId}:${Date.now()}`,
      metadata: { surface: "render-queue", mode },
    });
    if (!queueReservation.ok) throw new Error("NEXORA_NO_CREDITS");
    const cost = queueReservation.cost;
    const queueOperationId = queueReservation.operationId;


    const spec = planRenderJob(data);

    const { data: job, error } = await supabase
      .from("nexora_creative_jobs")
      .insert({
        user_id: userId,
        input: data as never,
        spec: spec as never,
        state: "QUEUED",
        progress: 0,
        status: "queued",
        cost,
        unlimited,
      } as never)
      .select("id,state,progress")
      .single();
    if (error) {
      await releaseCredits(queueOperationId, "enqueue_failed");
      throw new Error(error.message);
    }
    await confirmCredits(queueOperationId, { aiReference: (job as { id?: string } | null)?.id ?? null });
    return job;
  });

export const getRenderJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: job, error } = await supabase
      .from("nexora_creative_jobs")
      .select("id,state,progress,video_url,error,segment_urls,audio_url,created_at,finished_at")
      .eq("id", data.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!job) throw new Error("Job não encontrado");
    return job;
  });

export const listRenderJobs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("nexora_creative_jobs")
      .select("id,state,progress,video_url,error,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const tickRenderJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => driveJob(data.id, context.userId));
