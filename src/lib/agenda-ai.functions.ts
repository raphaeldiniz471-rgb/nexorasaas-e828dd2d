import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { aiGateway } from "@/lib/ai/gateway.server";
import { runWithQualityGate, evaluateAgendaInsight, QualityGateFailure, logQualityFallback } from "@/lib/quality-gate.server";

const InsightSchema = z.object({
  summary: z.string(),
  priorities: z.array(z.string()).max(5),
  alerts: z.array(z.string()).max(5),
  suggestion: z.string(),
});

export const getAgendaInsights = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const now = new Date();
    const in14 = new Date(now.getTime() + 14 * 24 * 3600 * 1000);

    const [{ data: appts }, { data: projects }] = await Promise.all([
      supabase.from("appointments").select("title,starts_at,ends_at,status,priority,category,location").gte("starts_at", new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString()).lte("starts_at", in14.toISOString()).order("starts_at"),
      supabase.from("projects").select("title,status").limit(20),
    ]);

    const prompt = `Você é a IA da Nexora, focada em produtividade e gestão de entregas.
Hoje é ${now.toISOString()}.

Compromissos (próximos 14 dias e últimos 7):
${JSON.stringify(appts ?? [], null, 2)}

Projetos:
${JSON.stringify(projects ?? [], null, 2)}

Analise e devolva um JSON com:
{ "summary": string, "priorities": string[] (máx 5), "alerts": string[] (máx 5), "suggestion": string }

Seja direto, sem firulas. Responda em português. Retorne SOMENTE o JSON.`;

    const { text } = await aiGateway.generate({
      userId: (context as any).userId ?? null,
      taskType: "medium",
      ruleCategory: "brain:crm",
      request: { prompt },
    });

    try {
      const raw = text.match(/\{[\s\S]*\}/)?.[0] ?? text;
      return InsightSchema.parse(JSON.parse(raw));
    } catch {
      return {
        summary: text.slice(0, 200),
        priorities: [],
        alerts: [],
        suggestion: "Revise sua agenda dos próximos dias.",
      };
    }
  });
