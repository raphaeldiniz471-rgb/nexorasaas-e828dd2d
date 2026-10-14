import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { PresentationModel } from "./model";

const modelSchema = z.object({
  title: z.string(), subtitle: z.string(), objective: z.string(), audience: z.string(),
  theme: z.enum(["editorial", "corporate", "classroom", "pitch"]), ratio: z.enum(["16:9", "4:3"]), createdAt: z.string(),
  slides: z.array(z.object({ id: z.string(), layout: z.enum(["cover", "statement", "split", "image", "summary"]), eyebrow: z.string().optional(), title: z.string(), body: z.string().optional(), bullets: z.array(z.string()).optional(), speakerNotes: z.string().optional(), image: z.object({ url: z.string(), sourceUrl: z.string(), title: z.string(), author: z.string().optional(), license: z.string().optional() }).optional() })),
});

export const getPresentation = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: deck, error } = await context.supabase.from("nexora_presentations").select("*").eq("id", data.id).single();
    if (error) throw error;
    const { data: version } = await context.supabase.from("nexora_presentation_versions").select("*").eq("presentation_id", data.id).eq("version", deck.current_version).single();
    return { deck, version, model: (version?.model ?? null) as PresentationModel | null };
  });

export const savePresentation = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().uuid(), model: modelSchema, note: z.string().max(160).default("Edição manual") }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: deck, error } = await context.supabase.from("nexora_presentations").select("current_version").eq("id", data.id).single();
    if (error) throw error;
    const version = deck.current_version + 1;
    const { auditPresentation } = await import("./model");
    const { fetchSlideImages, presentationToPdf, presentationToPptx } = await import("./export.server");
    const photos = await fetchSlideImages(data.model as PresentationModel);
    const audit = auditPresentation(data.model as PresentationModel);
    const { error: insertError } = await context.supabase.from("nexora_presentation_versions").insert({ presentation_id: data.id, user_id: context.userId, version, model: data.model, pdf_base64: presentationToPdf(data.model as PresentationModel, photos), pptx_base64: presentationToPptx(data.model as PresentationModel, photos), audit, change_note: data.note });
    if (insertError) throw insertError;
    const { error: updateError } = await context.supabase.from("nexora_presentations").update({ current_version: version, title: data.model.title, status: "COMPLETED" }).eq("id", data.id);
    if (updateError) throw updateError;
    return { version, audit };
  });

export const exportPresentation = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().uuid(), format: z.enum(["pdf", "pptx"]) }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: deck, error } = await context.supabase.from("nexora_presentations").select("title,current_version").eq("id", data.id).single();
    if (error) throw error;
    const { data: version, error: versionError } = await context.supabase.from("nexora_presentation_versions").select("pdf_base64,pptx_base64").eq("presentation_id", data.id).eq("version", deck.current_version).single();
    if (versionError) throw versionError;
    return { base64: data.format === "pdf" ? version.pdf_base64 : version.pptx_base64, filename: `${deck.title}.${data.format}`, mimeType: data.format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.presentationml.presentation" };
  });