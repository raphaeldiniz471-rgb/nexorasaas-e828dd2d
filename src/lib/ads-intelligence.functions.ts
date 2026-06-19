import { createServerFn } from "@tanstack/react-start";
import { Output } from "ai";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { aiGateway } from "./ai/gateway.server";

const MetricsSchema = z.object({
  platform: z.enum(["meta", "google"]),
  spend: z.number().optional(),
  impressions: z.number().optional(),
  clicks: z.number().optional(),
  ctr: z.number().optional(),
  cpc: z.number().optional(),
  cpm: z.number().optional(),
  conversions: z.number().optional(),
  cpa: z.number().optional(),
  roas: z.number().optional(),
  frequency: z.number().optional(),
  qualityScore: z.number().optional(),
  notes: z.string().optional(),
});

const AuditOutput = z.object({
  scoreOverall: z.number(),
  scores: z.object({
    criativos: z.number(),
    campanhas: z.number(),
    conversao: z.number(),
    landingPage: z.number(),
    rastreamento: z.number(),
    oferta: z.number(),
  }),
  diagnostics: z.array(z.object({
    severity: z.enum(["critico", "alto", "medio", "baixo"]),
    title: z.string(),
    whatsWrong: z.string(),
    why: z.string(),
    impact: z.string(),
    fix: z.string(),
  })),
  recommendations: z.object({
    headlines: z.array(z.string()),
    copies: z.array(z.string()),
    ctas: z.array(z.string()),
    audiences: z.array(z.string()),
    angles: z.array(z.string()),
    videoHooks: z.array(z.string()),
    budgetTips: z.array(z.string()),
  }),
  summary: z.string(),
});

export const auditCampaign = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({
      product: z.string().min(3).max(2000),
      objective: z.string().optional(),
      metrics: z.array(MetricsSchema).min(1),
      landingUrl: z.string().url().optional(),
      creativeNotes: z.string().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const { data: adminRole } = await supabase
      .from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
    const unlimited =
      adminRole?.role === "admin" ||
      String(claims?.email ?? "").toLowerCase() === "raphaeldiniz471@gmail.com";
    if (!unlimited) {
      await supabase.rpc("nexora_consume_credits", {
        _user_id: userId, _amount: 2, _kind: "ads_audit",
        _description: "Auditoria de tráfego pago",
        _project_id: undefined as unknown as string,
      });
    }

    const prompt = `Você é o Nexora Ads Intelligence — um especialista sênior em tráfego pago (Meta Ads + Google Ads), CRO e copywriting de alta performance.

PRODUTO/OFERTA: ${data.product}
OBJETIVO: ${data.objective || "conversão / vendas"}
LANDING: ${data.landingUrl || "—"}
NOTAS DE CRIATIVOS: ${data.creativeNotes || "—"}

MÉTRICAS:
${data.metrics.map(m => `- [${m.platform}] gasto:${m.spend ?? "?"} imp:${m.impressions ?? "?"} cliques:${m.clicks ?? "?"} ctr:${m.ctr ?? "?"}% cpc:${m.cpc ?? "?"} cpm:${m.cpm ?? "?"} conv:${m.conversions ?? "?"} cpa:${m.cpa ?? "?"} roas:${m.roas ?? "?"} freq:${m.frequency ?? "?"} qs:${m.qualityScore ?? "?"} obs:${m.notes ?? "—"}`).join("\n")}

Faça AUDITORIA COMPLETA em PT-BR:
1) scoreOverall (0-100) e scores por categoria (criativos, campanhas, conversao, landingPage, rastreamento, oferta).
2) diagnostics: lista priorizada com severity, o que está errado, por quê, impacto no resultado, e fix prático.
3) recommendations: 4-6 itens em cada (headlines, copies, ctas, audiences, angles, videoHooks, budgetTips) — específicos ao produto e às métricas.
4) summary: 2-3 frases executivas dizendo onde está o maior gargalo (criativo? oferta? landing? rastreamento?).

Sem clichês de IA. Linguagem direta de especialista.`;

    const { output } = await aiGateway.generate({
      userId,
      taskType: "complex",
      costCredits: unlimited ? 0 : 2,
      request: {
        output: Output.object({ schema: AuditOutput }),
        prompt,
      } as Parameters<typeof aiGateway.generate>[0]["request"],
    });

    return output as z.infer<typeof AuditOutput>;
  });

export const adsConsult = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({
      question: z.string().min(2).max(2000),
      context: z.string().max(8000).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const { data: adminRole } = await supabase
      .from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
    const unlimited =
      adminRole?.role === "admin" ||
      String(claims?.email ?? "").toLowerCase() === "raphaeldiniz471@gmail.com";
    if (!unlimited) {
      await supabase.rpc("nexora_consume_credits", {
        _user_id: userId, _amount: 1, _kind: "ads_consult",
        _description: "Consulta IA tráfego",
        _project_id: undefined as unknown as string,
      });
    }

    const prompt = `Você é o Consultor de Tráfego Nexora — especialista sênior em Meta Ads, Google Ads, CRO e copy.
${data.context ? `CONTEXTO DA CONTA:\n${data.context}\n` : ""}
PERGUNTA: ${data.question}

Responda em PT-BR de forma direta, prática e acionável. Use bullets quando ajudar. Sem rodeios, sem clichês de IA.`;

    const { output } = await aiGateway.generate({
      userId,
      taskType: "medium",
      costCredits: unlimited ? 0 : 1,
      request: {
        output: Output.object({ schema: z.object({ answer: z.string() }) }),
        prompt,
      } as Parameters<typeof aiGateway.generate>[0]["request"],
    });

    return output as { answer: string };
  });
