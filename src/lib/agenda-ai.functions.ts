import { createServerFn } from "@tanstack/react-start";
import { generateText, Output } from "ai";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

const InsightSchema = z.object({
  summary: z.string(),
  priorities: z.array(z.string()).max(5),
  alerts: z.array(z.string()).max(5),
  suggestion: z.string(),
});

export const getAgendaInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const now = new Date();
    const in14 = new Date(now.getTime() + 14 * 24 * 3600 * 1000);

    const [{ data: appts }, { data: projects }] = await Promise.all([
      supabase.from("appointments").select("title,starts_at,ends_at,status,priority,category,location").gte("starts_at", new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString()).lte("starts_at", in14.toISOString()).order("starts_at"),
      supabase.from("projects").select("title,status,deadline").limit(20),
    ]);

    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");
    const gateway = createLovableAiGatewayProvider(key);

    const prompt = `Você é a IA da Nexora, focada em produtividade e gestão de entregas.
Hoje é ${now.toISOString()}.

Compromissos (próximos 14 dias e últimos 7):
${JSON.stringify(appts ?? [], null, 2)}

Projetos:
${JSON.stringify(projects ?? [], null, 2)}

Analise e devolva:
- summary: 1 frase curta sobre como está a semana do usuário (PT-BR).
- priorities: até 5 tarefas prioritárias do dia/semana (mais urgentes primeiro).
- alerts: até 5 alertas críticos (atrasos, conflitos de horário, sobrecarga em um dia).
- suggestion: 1 sugestão concreta para organizar melhor o dia.

Seja direto, sem firulas. Responda sempre em português.`;

    const { output } = await generateText({
      model: gateway("google/gemini-3-flash-preview"),
      output: Output.object({ schema: InsightSchema }),
      prompt,
    });

    return output;
  });
