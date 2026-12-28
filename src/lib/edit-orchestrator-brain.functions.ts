import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { orchestrateEditHandler } from "./edit-orchestrator-brain.server";

export const orchestrateEdit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      projectId: z.string().uuid(),
      prompt: z.string().trim().min(1).max(4000),
      currentPageId: z.string().uuid().optional().nullable(),
      selectedComponentId: z.string().uuid().optional().nullable(),
      context: z.record(z.string(), z.unknown()).optional(),
      assetUrls: z.array(z.string().url().max(2000)).max(12).optional(),
    }).parse(d),
  )
  .handler(orchestrateEditHandler);
