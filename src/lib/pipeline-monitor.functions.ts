/**
 * Server functions do Pipeline Monitor — expõe o dashboard ao owner.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertOwner(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles").select("role")
    .eq("user_id", userId).eq("role", "owner").maybeSingle();
  if (!data) throw new Error("OWNER_ONLY");
}

export const getPipelineDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId);
    const { loadPipelineDashboard } = await import("./pipeline-monitor.server");
    return loadPipelineDashboard(300);
  });
