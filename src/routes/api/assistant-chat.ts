import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { createClient } from "@supabase/supabase-js";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import type { Database } from "@/integrations/supabase/types";

function createAuthenticatedClient(token: string) {
  const SUPABASE_URL = process.env.SUPABASE_URL!;
  const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY!;
  const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function buildContext(token: string) {
  const supabase = createAuthenticatedClient(token);
  const now = new Date();
  const start = new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString();
  const end = new Date(now.getTime() + 14 * 24 * 3600 * 1000).toISOString();
  const [appts, projects, txs, sales, sites] = await Promise.all([
    supabase
      .from("appointments")
      .select("title,starts_at,status,priority")
      .gte("starts_at", start)
      .lte("starts_at", end)
      .limit(40),
    supabase.from("projects").select("title,status,progress,deadline").limit(20),
    supabase
      .from("transactions")
      .select("type,amount,description,occurred_at")
      .gte("occurred_at", start.slice(0, 10))
      .limit(40),
    supabase
      .from("payment_sales")
      .select("amount,status,created_at,gateway")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("published_sites").select("slug,created_at").limit(20),
  ]);
  return {
    now: now.toISOString(),
    appointments: appts.data ?? [],
    projects: projects.data ?? [],
    transactions: txs.data ?? [],
    sales: sales.data ?? [],
    sites: sites.data ?? [],
  };
}

export const Route = createFileRoute("/api/assistant-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        if (!auth.startsWith("Bearer ")) return new Response("Unauthorized", { status: 401 });
        const token = auth.slice(7);
        const authClient = createAuthenticatedClient(token);
        const { data: identity, error: authError } = await authClient.auth.getUser(token);
        if (authError || !identity.user) return new Response("Unauthorized", { status: 401 });

        const { messages } = (await request.json()) as { messages?: UIMessage[] };
        if (!Array.isArray(messages) || messages.length > 50)
          return new Response("Messages required", { status: 400 });

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        const snapshot = await buildContext(token);
        const gateway = createLovableAiGatewayProvider(key);

        const hasData =
          snapshot.appointments.length +
            snapshot.projects.length +
            snapshot.transactions.length +
            snapshot.sales.length +
            snapshot.sites.length >
          0;

        const system = `Você é a Assistente Nexora — IA oficial integrada à conta deste usuário específico na plataforma Nexora SaaS.

REGRAS ABSOLUTAS:
1. Responda EXCLUSIVAMENTE com base nos dados reais da conta do usuário logado fornecidos abaixo (CONTEXTO DO USUÁRIO).
2. NUNCA invente tarefas, projetos, páginas, números, datas, estatísticas ou recomendações que não estejam no contexto.
3. NUNCA use conhecimento genérico quando a pergunta depender dos dados da conta.
4. Se não houver dados suficientes no contexto para responder, diga exatamente:
   "Ainda não encontrei dados suficientes na sua conta da Nexora para responder essa pergunta. Conforme você criar páginas, projetos, tarefas e utilizar a plataforma, poderei fornecer análises e recomendações personalizadas."
5. Sempre se refira aos dados como "suas tarefas", "seus projetos", "sua agenda", "suas páginas", "sua conta da Nexora".
6. Responda em português, direto, conciso. Quando útil, use o formato: Resumo → Dados encontrados → Recomendação.
7. Não misture dados de outros usuários — você só tem acesso aos dados deste usuário.

ESTADO DA CONTA: ${hasData ? "com dados" : "conta praticamente vazia — provavelmente não há informações suficientes para a maioria das perguntas"}.

CONTEXTO DO USUÁRIO (JSON, dados reais desta conta):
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
