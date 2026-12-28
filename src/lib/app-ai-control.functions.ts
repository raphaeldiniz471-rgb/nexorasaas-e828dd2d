/** Controle da IA dos apps pelo dono: uso, pausa e chave própria (OpenAI) cifrada em nx_app_providers. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const P = z.object({ projectId: z.string().uuid() });
type Ctx = { supabase: { from: (t: string) => any } };
async function own(ctx: Ctx, id: string) {
  const { data } = await ctx.supabase.from("ai_builder_projects").select("id").eq("id", id).maybeSingle();
  if (!data) throw new Error("Projeto não encontrado");
}

export const getAiControl = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => P.parse(d))
  .handler(async ({ data, context }) => {
    await own(context as never, data.projectId);
    const { loadCapState } = await import("@/lib/nexora-engine-v2/orchestrator.server");
    const k = (await loadCapState(data.projectId)).ai_image?.keys?.api_key as string | undefined;
    return { byok: !!k, hint: k ? `…${k.slice(-4)}` : null };
  });

export const saveAiKey = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => P.extend({ key: z.string().trim().max(300) }).parse(d))
  .handler(async ({ data, context }) => {
    await own(context as never, data.projectId);
    const { saveCapState } = await import("@/lib/nexora-engine-v2/orchestrator.server");
    const uid = (context as { userId: string }).userId;
    if (!data.key) { await saveCapState(data.projectId, uid, { ai_image: { provider: null, keys: {} } }); return { ok: true }; }
    const t = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${data.key}` } }).catch(() => null);
    if (!t?.ok) return { ok: false, error: "Chave recusada pela OpenAI. Confira e tente de novo." };
    await saveCapState(data.projectId, uid, { ai_image: { provider: "openai", keys: { api_key: data.key } } });
    return { ok: true };
  });
