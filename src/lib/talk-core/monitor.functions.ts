import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireMonitorOwner } from "./monitor";
export const getTalkMonitor = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireMonitorOwner(context.supabase, context.userId);
    const [{ supabaseAdmin }, { readMonitor }] = await Promise.all([
      import("@/integrations/supabase/client.server"), import("./monitor.server"),
    ]);
    return readMonitor(supabaseAdmin);
  });