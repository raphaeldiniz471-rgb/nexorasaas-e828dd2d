import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, createUIMessageStream, createUIMessageStreamResponse, type UIMessage } from "ai";
import { createClient } from "@supabase/supabase-js";
import { aiGateway } from "@/lib/ai/gateway.server";
import {
  runWithQualityGate,
  evaluateAssistantText,
  QualityGateFailure,
  logQualityFallback,
} from "@/lib/quality-gate.server";
import type { Database } from "@/integrations/supabase/types";

function createAuthenticatedClient(token: string) {
  const SUPABASE_URL = process.env.SUPABASE_URL!;
  const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY!;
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
    supabase.from("appointments").select("title,starts_at,status,priority").gte("starts_at", start).lte("starts_at", end).limit(40),
    supabase.from("projects").select("title,status,progress").limit(20),
    supabase.from("transactions").select("type,amount,description,occurred_at").gte("occurred_at", start.slice(0, 10)).limit(40),
    supabase.from("payment_sales").select("amount,status,created_at,gateway").order("created_at", { ascending: false }).limit(20),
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
        const userId = identity.user.id;

        const { messages } = (await request.json()) as { messages?: UIMessage[] };
        if (!Array.isArray(messages) || messages.length > 50)
          return new Response("Messages required", { status: 400 });

        const snapshot = await buildContext(token);
        const hasData =
          snapshot.appointments.length + snapshot.projects.length + snapshot.transactions.length +
          snapshot.sales.length + snapshot.sites.length > 0;

        const system = `Você é a Assistente Nexora — IA oficial integrada à conta deste usuário específico na plataforma Nexora SaaS.

REGRAS ABSOLUTAS:
1. Responda EXCLUSIVAMENTE com base nos dados reais da conta do usuário logado fornecidos abaixo (CONTEXTO DO USUÁRIO).
2. NUNCA invente tarefas, projetos, páginas, números, datas, estatísticas ou recomendações que não estejam no contexto.
3. NUNCA use conhecimento genérico quando a pergunta depender dos dados da conta.
4. Se não houver dados suficientes no contexto para responder, diga exatamente:
   "Ainda não encontrei dados suficientes na sua conta da Nexora para responder essa pergunta. Conforme você criar páginas, projetos, tarefas e utilizar a plataforma, poderei fornecer análises e recomendações personalizadas."
5. Sempre se refira aos dados como "suas tarefas", "seus projetos", "sua agenda", "suas páginas", "sua conta da Nexora".
6. Responda em português, direto, conciso.
7. Não misture dados de outros usuários — você só tem acesso aos dados deste usuário.

ESTADO DA CONTA: ${hasData ? "com dados" : "conta praticamente vazia"}.

CONTEXTO DO USUÁRIO (JSON):
${JSON.stringify(snapshot, null, 2)}`;

        const modelMessages = await convertToModelMessages(messages);
        const startedAt = Date.now();
        const fallbackText = "Ainda não consegui gerar uma resposta com qualidade suficiente. Pode reformular a pergunta?";

        // Buffer → Quality Gate → Stream
        let finalText = "";
        try {
          const { output } = await runWithQualityGate<string>({
            flow: "assistant-chat",
            userId,
            maxAttempts: 2,
            minScore: 70,
            generate: async (_a, prev) => {
              const retryHint = prev ? `\n\n[Ajuste requerido: ${prev.report.issues.map((i) => i.message).slice(0, 3).join("; ")}]` : "";
              const { text } = await aiGateway.generate({
                userId,
                taskType: "medium",
                ruleCategory: "brain:messages",
                request: { system: system + retryHint, messages: modelMessages },
              });
              return (text || "").trim();
            },
            evaluate: (t) => evaluateAssistantText(t),
            meta: { area: "assistant-chat" },
          });
          finalText = output;
        } catch (err) {
          const reason = err instanceof QualityGateFailure ? "quality_gate_failed" : "gateway_error";
          await logQualityFallback({ flow: "assistant-chat", userId, reason, startedAt });
          console.error("[assistant-chat] fallback:", (err as Error)?.message);
          finalText = fallbackText;
        }

        const stream = createUIMessageStream({
          execute: ({ writer }) => {
            const id = crypto.randomUUID();
            writer.write({ type: "text-start", id });
            writer.write({ type: "text-delta", id, delta: finalText });
            writer.write({ type: "text-end", id });
          },
          originalMessages: messages,
        });
        return createUIMessageStreamResponse({ stream });
      },
    },
  },
});
