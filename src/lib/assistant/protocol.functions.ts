import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveAssistantLevelState } from "@/lib/assistant-level.functions";

const input = z.object({
  messageId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  credentials: z.array(z.object({ username: z.string().max(8192).optional(), secret: z.string().max(8192).optional() }).strict()).min(1).max(10),
  inputs: z.record(z.string().regex(/^[\w-]{1,80}$/), z.string().max(4000)).default({}),
  schedule: z.unknown(),
  confirmed: z.literal(true),
}).strict();

/** Saves the server-held draft; the browser cannot alter destination or method. */
export const saveProtocolAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => input.parse(d))
  .handler(async ({ data, context }) => {
    const { levelAllows } = await import("@/lib/assistant/levels");
    const level = await resolveAssistantLevelState(context.userId);
    if (!levelAllows(level.effective, "external_orchestration")) throw new Error("Integrações externas exigem o nível Plus.");
    const { saveProtocolAutomationForUser } = await import("@/lib/assistant/protocol-synth.server");
    return saveProtocolAutomationForUser({ supabase: context.supabase, userId: context.userId, ...data });
  });