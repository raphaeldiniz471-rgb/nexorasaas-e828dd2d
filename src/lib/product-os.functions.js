import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { productOS } from "./product-os.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export const runProductOSAudit = createServerFn({ method: "POST" })
    .middleware([requireSupabaseAuth])
    .input(z.object({ projectId: z.string() }))
    .handler(async ({ data, context }) => {
    // Note: react-start createServerFn uses 'data' for the input validator result
    return await productOS.runFullAudit(data.projectId, context.userId);
});
export const getOSStatus = createServerFn({ method: "GET" })
    .middleware([requireSupabaseAuth])
    .handler(async () => {
    return await productOS.verifyIntegrity();
});
