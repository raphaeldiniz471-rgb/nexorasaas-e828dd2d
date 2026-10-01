import type { SupabaseClient } from "@supabase/supabase-js";
import { buildPresentation } from "./engine.server";
import { auditPresentation } from "./model";
import { presentationToPdf, presentationToPptx } from "./export.server";

export async function createPresentation(db: SupabaseClient, userId: string, request: string, conversationId?: string | null) {
  const { loadServerExperience } = await import("@/lib/experience.server");
  const experience = await loadServerExperience(db as never, userId);
  const { OPERATION, buildIdempotencyKey } = await import("@/lib/credit-engine/policy");
  const { withCredits } = await import("@/lib/credit-engine/engine.server");
  const creditRun = await withCredits({
    userId, operation: OPERATION.DOCUMENT,
    idempotencyKey: buildIdempotencyKey(["slides", userId, conversationId, request.slice(0, 180)]),
    correlationId: conversationId ?? null,
    metadata: { format: "slides" },
  }, async () => buildPresentation(request, experience.preferred_language));
  if (!creditRun.ok) throw new Error(creditRun.denial.message);
  const model = creditRun.result;
  const { data: deck, error } = await db.from("nexora_presentations").insert({ user_id: userId, conversation_id: conversationId ?? null, title: model.title, request, status: "CREATING" }).select("id").single();
  if (error) throw error;
  const { data: job, error: jobError } = await db.from("nexora_presentation_jobs").insert({ presentation_id: deck.id, user_id: userId, version: 1, state: "RENDERING", progress: 75 }).select("id").single();
  if (jobError) throw jobError;
  const audit = auditPresentation(model);
  const { error: versionError } = await db.from("nexora_presentation_versions").insert({ presentation_id: deck.id, user_id: userId, version: 1, model, audit, pdf_base64: presentationToPdf(model), pptx_base64: presentationToPptx(model) });
  if (versionError) throw versionError;
  await Promise.all([
    db.from("nexora_presentations").update({ status: "COMPLETED" }).eq("id", deck.id),
    db.from("nexora_presentation_jobs").update({ state: "COMPLETED", progress: 100 }).eq("id", job.id),
    db.from("nexora_presentation_job_events").insert({ job_id: job.id, user_id: userId, state: "COMPLETED", message: `Apresentação auditada com nota ${audit.score}.` }),
    ...model.slides.filter((slide) => slide.image).map((slide) => db.from("nexora_presentation_assets").insert({ presentation_id: deck.id, user_id: userId, slide_id: slide.id, url: slide.image?.url ?? "", source_url: slide.image?.sourceUrl ?? "", title: slide.image?.title ?? "Imagem", author: slide.image?.author ?? null, license: slide.image?.license ?? null })),
  ]);
  return { presentationId: deck.id, jobId: job.id, title: model.title, slideCount: model.slides.length, audit };
}