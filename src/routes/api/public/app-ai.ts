/**
 * Canal 4 (Fila de IA): cliente logado no app gera imagem. Reserva atômica no banco
 * (limites por cliente/app + débito dos créditos comprados do dono) ANTES da chamada;
 * falha estorna. 402/403 do gateway pausa o app até o dono liberar.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (b: unknown, s = 200) => Response.json(b, { status: s, headers: { ...cors, "Cache-Control": "no-store" } });
const ipOf = (r: Request) => r.headers.get("cf-connecting-ip") ?? r.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
const body = z.object({ p: z.string().uuid(), prompt: z.string().trim().min(3).max(600) });

export const AI_LIMIT_MSG: Record<string, [number, string]> = {
  pausado: [503, "A geração está pausada pelo app no momento. Tente mais tarde."],
  fila: [429, "Sua imagem anterior ainda está sendo criada. Aguarde ela terminar."],
  dia: [429, "Você atingiu o limite de 10 imagens hoje. Volte amanhã."],
  hora: [429, "Muita gente gerando agora. Tente de novo em alguns minutos."],
  saldo: [402, "O app está sem créditos de geração no momento."],
  projeto: [404, "App não encontrado."],
};

export const Route = createFileRoute("/api/public/app-ai")({
  server: { handlers: {
    OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
    POST: async ({ request }) => {
      const r = body.safeParse(await request.json().catch(() => null));
      if (!r.success) return reply({ error: "Descreva a imagem (3 a 600 letras)." }, 400);
      const d = r.data, secret = process.env.APP_AUTH_SECRET, key = process.env.LOVABLE_API_KEY;
      if (!secret || !key) return reply({ error: "Serviço indisponível" }, 503);
      const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
      const { verifyToken } = await import("@/lib/app-auth");
      const c = await verifyToken<{ u: string; p: string; k: string }>(token, secret);
      if (!c || c.k !== "s" || c.p !== d.p) return reply({ error: "Entre na sua conta para gerar." }, 401);
      const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
      const { data: acc } = await db.from("app_end_users").select("id").eq("id", c.u).eq("project_id", d.p).maybeSingle();
      if (!acc) return reply({ error: "Entre na sua conta para gerar." }, 401);
      const { loadCapState } = await import("@/lib/nexora-engine-v2/orchestrator.server");
      const own = (await loadCapState(d.p).catch(() => ({}) as Record<string, never>)).ai_image?.keys?.api_key as string | undefined;
      const { data: res, error } = await db.rpc("nx_app_ai_reserve", { p_project: d.p, p_user: acc.id, p_prompt: d.prompt, p_ip: ipOf(request), p_cost: own ? 0 : 1 });
      const out = res as { id?: string; error?: string } | null;
      if (error || !out) return reply({ error: "Não foi possível iniciar." }, 500);
      if (out.error) { const [s, m] = AI_LIMIT_MSG[out.error] ?? [400, "Não foi possível iniciar."]; return reply({ error: m, code: out.error }, s); }
      const job = out.id!;
      const finish = (ok: boolean, path: string | null, err: string | null) => db.rpc("nx_app_ai_finish", { p_job: job, p_ok: ok, p_path: path ?? "", p_error: err ?? "" });
      try {
        const g = await fetch(own ? "https://api.openai.com/v1/images/generations" : "https://ai.gateway.lovable.dev/v1/images/generations", {
          method: "POST", headers: { Authorization: `Bearer ${own ?? key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: own ? "gpt-image-1" : "openai/gpt-image-2.5-sunburst", prompt: d.prompt, quality: "low", size: "1024x1024" }),
        });
        if (!g.ok && own) {
          await finish(false, null, `own_${g.status}`);
          return reply({ error: g.status === 429 ? "Muita gente gerando agora. Tente de novo em alguns minutos." : "A chave de IA do app não funcionou. Avise o dono." }, g.status === 429 ? 429 : 502);
        }
        if (!g.ok) {
          if (g.status === 402 || g.status === 403) await db.from("nx_app_ai_pause").upsert({ project_id: d.p, reason: `gateway_${g.status}` });
          const { providerErrorMessage } = await import("@/lib/nexora-engine-v2/ai-gateway");
          await finish(false, null, `gateway_${g.status}`);
          return reply({ error: g.status === 402 || g.status === 403 ? "A geração está pausada pelo app no momento." : providerErrorMessage(g.status) }, g.status === 429 ? 429 : 502);
        }
        const j = (await g.json()) as { data?: Array<{ b64_json?: string }> };
        const b64 = j.data?.[0]?.b64_json;
        if (!b64) { await finish(false, null, "sem_imagem"); return reply({ error: "A IA não devolveu imagem para esse pedido." }, 422); }
        const path = `app-ai/${d.p}/${job}.png`;
        const up = await db.storage.from("ai-site-images").upload(path, Uint8Array.from(atob(b64), (x) => x.charCodeAt(0)), { contentType: "image/png", upsert: true });
        if (up.error) { await finish(false, null, "upload"); return reply({ error: "Não foi possível salvar a imagem." }, 500); }
        await finish(true, path, null);
        return reply({ ok: true, id: job, url: `/api/public/site-image?path=${encodeURIComponent(path)}` });
      } catch {
        await finish(false, null, "rede");
        return reply({ error: "O serviço de IA não respondeu. Seu crédito foi devolvido." }, 502);
      }
    },
  } },
});
