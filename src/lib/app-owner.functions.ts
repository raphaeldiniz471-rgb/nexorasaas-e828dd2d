import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Abre a conta de dono do app gerado para o criador do projeto (sessão Nexora obrigatória). */
export const ownerAppSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: z.string().uuid(), s: z.string().min(10).max(1000).nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const { appOwnerSession, AppAuthError } = await import("@/lib/app-auth.server");
    try {
      return { ...(await appOwnerSession(data.projectId, context.userId, data.s)), error: null };
    } catch (e) {
      if (e instanceof AppAuthError) return { pending: false, same: false, session: null, error: e.message };
      throw e;
    }
  });
