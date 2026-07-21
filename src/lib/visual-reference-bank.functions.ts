/**
 * Server functions do Banco Visual — chamadas client-side com auth.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const IngestSchema = z.object({
  imageUrl: z.string().url(),
  source: z.enum(["user_upload", "ai_generated", "seed", "external"]).default("user_upload"),
  hintNiche: z.string().nullable().optional(),
});

const QuerySchema = z.object({
  niche: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  device: z.enum(["desktop", "tablet", "mobile"]).nullable().optional(),
  limit: z.number().int().min(1).max(20).optional(),
});

export const ingestVisualReference = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => IngestSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: role } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!role) throw new Error("FORBIDDEN");
    const { ingestReference } = await import("./visual-reference-bank.server");
    return ingestReference({
      imageUrl: data.imageUrl,
      source: data.source,
      hintNiche: data.hintNiche ?? null,
    });
  });

export const queryVisualReferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => QuerySchema.parse(input))
  .handler(async ({ data }) => {
    const { findReferences } = await import("./visual-reference-bank.server");
    return findReferences({
      niche: data.niche ?? null,
      category: data.category ?? null,
      device: data.device ?? null,
      limit: data.limit,
    });
  });

export const tickVisualReferenceExpansion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: role } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!role) throw new Error("FORBIDDEN");
    const { runLibraryTick } = await import("./visual-reference-bank.server");
    return runLibraryTick();
  });
