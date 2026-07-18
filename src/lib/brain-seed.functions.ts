/**
 * Server function admin-only para disparar o seed dos cérebros manualmente.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const seedBrainKnowledgeFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { only?: string }) => data)
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase
      .rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden");
    const { seedBrainKnowledge } = await import("@/lib/brain-knowledge-seeder.server");
    return await seedBrainKnowledge(data.only);
  });
