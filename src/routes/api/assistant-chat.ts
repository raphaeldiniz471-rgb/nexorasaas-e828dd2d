import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { createClient } from "@supabase/supabase-js";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import type { Database } from "@/integrations/supabase/types";

async function buildContext(token: string) {
  const SUPABASE_URL = process.env.SUPABASE_URL!;
  const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY!;
  const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const now = new Date();
  const start = new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString();
  const end = new Date(now.getTime() + 14 * 24 * 3600 * 1000).toISOString();
  const [appts, projects, txs, sales, sites] = await Promise.all([
    supabase.from("appointments").select("title,starts_at,status,priority").gte("starts_at", start).lte("starts_at", end).limit(40),
    supabase.from("projects").select("title,status,progress,deadline").limit(20),
    supabase.from("transactions").select("type,amount,description,occurred_at").gte("occurred_at", start.slice(0, 10)).limit(40),
    supabase.from("payment_sales").select("amount,status,created_at,gateway").order("created_at", { ascending: false }).limit(20),
    supabase.from("published_sites").select("slug,created_at").limit(20),
  ]);
  return { now: now.toISOString(), appointments: appts.data ?? [], projects: projects.data ?? [], transactions: txs.data ?? [], sales: sales.data ?? [], sites: sites.data ?? [] };
}

export const Route = createFileRoute("/api/assistant-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        if (!auth.startsWith("Bearer ")) return new Response("Unauthorized", { status: 401 });
        const token = auth.slice(7);

        const { messages } = (await request.json()) as { messages?: UIMessage[] };
        if (!Array.isArray(messages)) return new Response("Messages required", { status: 400 });

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        const snapshot = await buildContext(token);
        const gateway = createLovableAiGatewayProvider(key);

        const system = `Você é o Assistente Nexora — copiloto executivo da plataforma Nexora SaaS.
Responda em português, de forma direta e útil, sempre baseando-se nos dados reais do usuário abaixo.
Se a pergunta for sobre tarefas/agenda/projetos/finanças/vendas/páginas, use os dados.
Se não souber, diga que não tem essa informação na plataforma.

CONTEXTO ATUAL DO USUÁRIO (JSON):
${JSON.stringify(snapshot, null, 2)}`;

        const result = streamText({
          model: gateway("google/gemini-3-flash-preview"),
          system,
          messages: await convertToModelMessages(messages),
        });

        return result.toUIMessageStreamResponse({ originalMessages: messages });
      },
    },
  },
});
