/**
 * Server functions do Pipeline Monitor — expõe o dashboard ao owner.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertOwner(userId: string) {
  const { assertOwnerAccess } = await import("@/lib/owner-guard.server");
  await assertOwnerAccess(userId);
}

export const getPipelineDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId);
    const { loadPipelineDashboard } = await import("./pipeline-monitor.server");
    return loadPipelineDashboard(300);
  });
