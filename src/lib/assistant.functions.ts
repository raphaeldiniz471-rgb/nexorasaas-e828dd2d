import { createServerFn } from "@tanstack/react-start";
import { generateText, Output } from "ai";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

async function buildSnapshot(supabase: any) {
  const now = new Date();
  const start = new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString();
  const end = new Date(now.getTime() + 14 * 24 * 3600 * 1000).toISOString();

  const [appts, projects, txs, sales, sites] = await Promise.all([
    supabase.from("appointments").select("title,starts_at,ends_at,status,priority,category").gte("starts_at", start).lte("starts_at", end).order("starts_at").limit(40),
    supabase.from("projects").select("title,status,progress,deadline,created_at").order("created_at", { ascending: false }).limit(20),
    supabase.from("transactions").select("type,amount,description,occurred_at").gte("occurred_at", start.slice(0, 10)).limit(60),
    supabase.from("payment_sales").select("amount,status,created_at,gateway").order("created_at", { ascending: false }).limit(30),
    supabase.from("published_sites").select("slug,created_at").order("created_at", { ascending: false }).limit(20),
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

const InsightsSchema = z.object({
  greeting: z.string(),
  summary: z.string(),
  cards: z.array(z.object({
    title: z.string(),
    value: z.string(),
    tone: z.enum(["info", "success", "warning", "danger"]),
  })).max(6),
  priorities: z.array(z.string()).max(5),
  alerts: z.array(z.string()).max(5),
  opportunities: z.array(z.string()).max(5),
  suggestion: z.string(),
});

export const getAssistantInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const snapshot = await buildSnapshot(supabase);

    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");
    const gateway = createLovableAiGatewayProvider(key);

    const hasData =
      snapshot.appointments.length + snapshot.projects.length + snapshot.transactions.length +
      snapshot.sales.length + snapshot.sites.length > 0;

    const prompt = `Você é a Assistente Nexora — IA oficial integrada à conta deste usuário na plataforma Nexora SaaS.

REGRAS:
- Use EXCLUSIVAMENTE os dados reais da conta abaixo. Nunca invente tarefas, projetos, números ou datas.
- Se não houver dados suficientes em alguma seção, devolva arrays vazios e diga no summary que a conta ainda tem poucos dados.
- Fale como assistente integrada: "suas tarefas", "seus projetos", "sua agenda", "sua conta da Nexora".

DADOS REAIS DA CONTA (JSON):
${JSON.stringify(snapshot, null, 2)}

Gere análise objetiva em português:
- greeting: saudação curta conforme hora atual (Bom dia/Boa tarde/Boa noite).
- summary: 1 frase resumindo o estado real da conta hoje${hasData ? "" : " (mencione que a conta ainda tem poucos dados)"}.
- cards: até 6 cards baseados em dados reais (ex: "4 tarefas pendentes hoje"). Se não houver dados, devolva [].
- priorities: até 5 prioridades acionáveis baseadas nos dados reais. [] se vazio.
- alerts: até 5 alertas reais (atrasos, vencimentos). [] se vazio.
- opportunities: até 5 oportunidades baseadas nos dados. [] se vazio.
- suggestion: 1 sugestão concreta baseada nos dados, ou convite a popular a conta se vazia.`;

    const fallback = {
      greeting: "Olá!",
      summary: hasData
        ? "Sua conta tem dados, mas a análise automática falhou. Tente novamente em instantes."
        : "Sua conta ainda tem poucos dados. Cadastre tarefas, projetos ou agendamentos para receber insights.",
      cards: [],
      priorities: [],
      alerts: [],
      opportunities: [],
      suggestion: hasData
        ? "Atualize a análise em alguns segundos."
        : "Comece criando uma tarefa ou agendamento.",
    };

    try {
      const { output } = await generateText({
        model: gateway("google/gemini-3-flash-preview"),
        output: Output.object({ schema: InsightsSchema }),
        prompt,
      });
      return output;
    } catch (err) {
      console.error("[assistant-insights] generation failed:", err);
      return fallback;
    }
  });

const PageSchema = z.object({
  score: z.number().min(0).max(100),
  strengths: z.array(z.string()).max(5),
  improvements: z.array(z.string()).max(5),
  summary: z.string(),
});

export const analyzePublishedSite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ slug: z.string() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: site, error } = await supabase.from("published_sites").select("*").eq("slug", data.slug).maybeSingle();
    if (error || !site) throw new Error("Página não encontrada");

    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");
    const gateway = createLovableAiGatewayProvider(key);

    const { output } = await generateText({
      model: gateway("google/gemini-3-flash-preview"),
      output: Output.object({ schema: PageSchema }),
      prompt: `Avalie a página abaixo (estrutura JSON do site Nexora) e devolva nota 0-100, pontos fortes e melhorias acionáveis (PT-BR).
${JSON.stringify(site, null, 2)}`,
    });
    return output;
  });

export const getAssistantSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => buildSnapshot(context.supabase));
