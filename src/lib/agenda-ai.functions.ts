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

    const userId = (context as any).userId ?? null;
    const startedAt = Date.now();
    const fallback = {
      summary: "Revisão automática indisponível no momento.",
      priorities: [] as string[],
      alerts: [] as string[],
      suggestion: "Revise sua agenda dos próximos dias.",
    };

    // CREDIT ENGINE — a análise por IA exige reserva aprovada.
    const { OPERATION } = await import("@/lib/credit-engine/policy");
    const { reserveCredits, confirmCredits, releaseCredits, buildIdempotencyKey } = await import(
      "@/lib/credit-engine/engine.server"
    );
    const reservation = await reserveCredits({
      userId: context.userId,
      operation: OPERATION.AI_QUESTION,
      idempotencyKey: buildIdempotencyKey(["agenda-insights", context.userId, Date.now()]),
      metadata: { surface: "agenda-insights" },
    });
    if (!reservation.ok) throw new Error(reservation.message);

    try {
      const { output } = await runWithQualityGate<z.infer<typeof InsightSchema>>({
        flow: "agenda-ai",
        userId: userId ?? "",
        maxAttempts: 2,
        minScore: 70,
        generate: async (_a, prev) => {
          const retry = prev ? `\n[Corrija: ${prev.report.issues.map((i) => i.message).slice(0, 3).join("; ")}]` : "";
          const { text } = await aiGateway.generate({
            userId,
            taskType: "medium",
            ruleCategory: "brain:crm",
            request: { prompt: prompt + retry },
          });
          try {
            const raw = text.match(/\{[\s\S]*\}/)?.[0] ?? text;
            return InsightSchema.parse(JSON.parse(raw));
          } catch {
            return { summary: "", priorities: [], alerts: [], suggestion: "" };
          }
        },
        evaluate: (o) => evaluateAgendaInsight(o),
        meta: { area: "agenda" },
      });
      await confirmCredits(reservation.operationId);
      return output;
    } catch (err) {
      await releaseCredits(reservation.operationId, "agenda_insights_failed");
      const reason = err instanceof QualityGateFailure ? "quality_gate_failed" : "gateway_error";
      await logQualityFallback({ flow: "agenda-ai", userId: userId ?? "", reason, startedAt });
      console.error("[agenda-ai] fallback:", (err as Error)?.message);
      return fallback;
    }
  });
