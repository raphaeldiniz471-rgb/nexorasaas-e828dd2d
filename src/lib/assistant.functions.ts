import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { aiGateway } from "@/lib/ai/gateway.server";
import { runWithQualityGate, evaluateAssistantText, evaluateFinanceResponse, QualityGateFailure, logQualityFallback } from "@/lib/quality-gate.server";


async function buildSnapshot(supabase: any) {
  const now = new Date();
  const start = new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString();
  const end = new Date(now.getTime() + 14 * 24 * 3600 * 1000).toISOString();
  const inactiveCutoff = new Date(now.getTime() - 14 * 24 * 3600 * 1000).toISOString();

  const [appts, projects, txs, sales, sites, crmClients, crmProjects, crmPayments] = await Promise.all([
    supabase.from("appointments").select("title,starts_at,ends_at,status,priority,category").gte("starts_at", start).lte("starts_at", end).order("starts_at").limit(40),
    supabase.from("projects").select("title,status,progress,created_at").order("created_at", { ascending: false }).limit(20),

    supabase.from("transactions").select("type,amount,description,occurred_at").gte("occurred_at", start.slice(0, 10)).limit(60),
    supabase.from("payment_sales").select("amount,status,created_at,gateway").order("created_at", { ascending: false }).limit(30),
    supabase.from("published_sites").select("slug,created_at").order("created_at", { ascending: false }).limit(20),
    supabase.from("crm_clients").select("id,full_name,status,last_activity_at").order("last_activity_at", { ascending: false }).limit(50),
    supabase.from("crm_projects").select("id,name,status,due_date,amount,client_id").order("due_date", { ascending: true }).limit(50),
    supabase.from("crm_payments").select("amount_total,amount_paid,status,client_id").limit(100),
  ]);

  const cClients = crmClients.data ?? [];
  const cProjects = crmProjects.data ?? [];
  const cPayments = crmPayments.data ?? [];

  return {
    now: now.toISOString(),
    appointments: appts.data ?? [],
    projects: projects.data ?? [],
    transactions: txs.data ?? [],
    sales: sales.data ?? [],
    sites: sites.data ?? [],
    crm: {
      clients: cClients,
      projects: cProjects,
      payments: cPayments,
      inactiveClients: cClients.filter((c: any) => c.last_activity_at < inactiveCutoff && c.status !== "finalizado"),
      pendingPayments: cPayments.filter((p: any) => ["pendente", "atrasado", "parcial"].includes(p.status)),
      projectsDueSoon: cProjects.filter((p: any) => {
        if (!p.due_date) return false;
        const days = (new Date(p.due_date).getTime() - now.getTime()) / 86400000;
        return days >= 0 && days <= 7 && p.status !== "concluido" && p.status !== "cancelado";
      }),
    },
  };
}



type Tone = "info" | "success" | "warning" | "danger";
type Card = { title: string; value: string; tone: Tone };

function greet(d: Date) {
  const h = d.getHours();
  if (h < 12) return "Bom dia!";
  if (h < 18) return "Boa tarde!";
  return "Boa noite!";
}

function computeInsights(snap: Awaited<ReturnType<typeof buildSnapshot>>) {
  const now = new Date(snap.now);
  const todayStr = now.toISOString().slice(0, 10);

  const todays = snap.appointments.filter((a: any) => (a.starts_at ?? "").slice(0, 10) === todayStr);
  const overdue = snap.appointments.filter(
    (a: any) => a.starts_at && new Date(a.starts_at) < now && a.status !== "done" && a.status !== "completed",
  );
  const upcoming = snap.appointments.filter((a: any) => a.starts_at && new Date(a.starts_at) > now);

  const activeProjects = snap.projects.filter((p: any) => p.status !== "done" && p.status !== "archived");
  const projectsDueSoon: any[] = [];


  const income = snap.transactions.filter((t: any) => t.type === "income").reduce((s: number, t: any) => s + Number(t.amount || 0), 0);
  const expense = snap.transactions.filter((t: any) => t.type === "expense").reduce((s: number, t: any) => s + Number(t.amount || 0), 0);

  const paidSales = snap.sales.filter((s: any) => ["paid", "approved", "completed"].includes(String(s.status).toLowerCase()));
  const salesTotal = paidSales.reduce((s: number, x: any) => s + Number(x.amount || 0), 0);

  const fmt = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const cards: Card[] = [];
  if (todays.length) cards.push({ title: "Hoje na agenda", value: `${todays.length} item(ns)`, tone: "info" });
  if (overdue.length) cards.push({ title: "Atrasados", value: `${overdue.length}`, tone: "danger" });
  if (upcoming.length) cards.push({ title: "Próximos compromissos", value: `${upcoming.length}`, tone: "info" });
  if (activeProjects.length) cards.push({ title: "Projetos ativos", value: `${activeProjects.length}`, tone: "info" });
  if (income || expense) cards.push({ title: "Saldo 7 dias", value: fmt(income - expense), tone: income - expense >= 0 ? "success" : "warning" });
  if (paidSales.length) cards.push({ title: "Vendas pagas", value: `${paidSales.length} · ${fmt(salesTotal)}`, tone: "success" });
  if (snap.sites.length) cards.push({ title: "Páginas publicadas", value: `${snap.sites.length}`, tone: "info" });

  const priorities: string[] = [];
  todays.slice(0, 3).forEach((a: any) => priorities.push(`Hoje: ${a.title}`));
  projectsDueSoon.slice(0, 2).forEach((p: any) => priorities.push(`Prazo próximo: ${p.title}`));
  (snap as any).crm?.projectsDueSoon?.slice(0, 2).forEach((p: any) => priorities.push(`Entrega CRM: ${p.name}`));

  const alerts: string[] = [];
  overdue.slice(0, 5).forEach((a: any) => alerts.push(`Atrasado: ${a.title}`));
  if (expense > income && (income || expense)) alerts.push(`Despesas (${fmt(expense)}) superam receitas (${fmt(income)}) nos últimos 7 dias.`);
  const crmSnap = (snap as any).crm;
  if (crmSnap?.inactiveClients?.length) alerts.push(`Você possui ${crmSnap.inactiveClients.length} cliente(s) sem atividade recente.`);
  if (crmSnap?.pendingPayments?.length) alerts.push(`Existem ${crmSnap.pendingPayments.length} pagamento(s) pendentes no CRM.`);

  const opportunities: string[] = [];
  if (snap.sites.length === 0) opportunities.push("Crie sua primeira página de vendas para começar a captar leads.");
  if (paidSales.length === 0 && snap.sites.length > 0) opportunities.push("Conecte um gateway de pagamento para registrar vendas reais.");
  if (activeProjects.length > 0 && projectsDueSoon.length === 0) opportunities.push("Defina prazos nos projetos ativos para acompanhar entregas.");
  if ((crmSnap?.clients?.length ?? 0) === 0) opportunities.push("Cadastre seus primeiros clientes no CRM Nexora.");

  return { cards: cards.slice(0, 6), priorities: priorities.slice(0, 5), alerts: alerts.slice(0, 5), opportunities: opportunities.slice(0, 5) };
}

export const getAssistantInsights = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    // CREDIT ENGINE — a resposta da IA só é gerada com reserva aprovada.
    const { OPERATION } = await import("@/lib/credit-engine/policy");
    const { reserveCredits, confirmCredits, releaseCredits, buildIdempotencyKey } = await import(
      "@/lib/credit-engine/engine.server"
    );
    const insightReservation = await reserveCredits({
      userId: context.userId,
      operation: OPERATION.AI_QUESTION,
      idempotencyKey: buildIdempotencyKey(["assistant-insights", context.userId, Date.now()]),
      metadata: { surface: "assistant-insights" },
    });
    // Sem créditos: o resumo continua disponível, apenas sem a parte gerada por IA.
    let insightConsumed = !insightReservation.ok;
    let usedAi = false;
    try {
    const snapshot = await buildSnapshot(supabase);
    const now = new Date(snapshot.now);

    const hasData =
      snapshot.appointments.length + snapshot.projects.length + snapshot.transactions.length +
      snapshot.sales.length + snapshot.sites.length > 0;

    const base = computeInsights(snapshot);

    let summary = hasData
      ? `Você tem ${snapshot.appointments.length} compromisso(s), ${snapshot.projects.length} projeto(s) e ${snapshot.sales.length} venda(s) recentes na sua conta.`
      : "Sua conta ainda tem poucos dados. Cadastre tarefas, projetos ou agendamentos para receber insights personalizados.";
    let suggestion = hasData
      ? "Foque hoje nos itens marcados como prioridade."
      : "Comece criando uma tarefa, um projeto ou publicando uma página.";

    if (hasData && insightReservation.ok) {
      usedAi = true;
      const userId = (context as any).userId ?? null;
      const startedAt = Date.now();
      const promptBase = `Você é a Assistente Nexora. Com base nos dados reais da conta, escreva:
RESUMO: 1 frase curta (máx 25 palavras) sobre o estado da conta hoje.
SUGESTAO: 1 sugestão concreta e acionável (máx 20 palavras).

Dados:
${JSON.stringify({
  appointments_today: base.priorities.length,
  overdue: snapshot.appointments.filter((a: any) => a.starts_at && new Date(a.starts_at) < now).length,
  active_projects: snapshot.projects.length,
  sales: snapshot.sales.length,
  sites: snapshot.sites.length,
}, null, 2)}

Responda EXATAMENTE neste formato:
RESUMO: ...
SUGESTAO: ...`;
      try {
        const { output: text } = await runWithQualityGate<string>({
          flow: "assistant-insights",
          userId: userId ?? "",
          maxAttempts: 2,
          minScore: 70,
          generate: async (_a, prev) => {
            const retry = prev ? `\n[Ajuste: ${prev.report.issues.map((i) => i.message).slice(0, 3).join("; ")}]` : "";
            const { text } = await aiGateway.generate({
              userId,
              taskType: "simple",
              ruleCategory: "brain:messages",
              brainName: "assistant_brain",
              flow: "assistant",
              useMemory: true,
              request: { prompt: promptBase + retry },
            });
            return (text || "").trim();
          },
          evaluate: (t) => evaluateAssistantText(t),
          meta: { area: "assistant-insights" },
        });
        const r = text.match(/RESUMO:\s*(.+)/i)?.[1]?.trim();
        const s = text.match(/SUGESTAO:\s*(.+)/i)?.[1]?.trim();
        if (r) summary = r;
        if (s) suggestion = s;
      } catch (err) {
        const reason = err instanceof QualityGateFailure ? "quality_gate_failed" : "gateway_error";
        await logQualityFallback({ flow: "assistant-insights", userId: userId ?? "", reason, startedAt });
        console.error("[assistant-insights] fallback:", (err as Error)?.message);
      }
    }


    if (insightReservation.ok && usedAi) {
      await confirmCredits(insightReservation.operationId);
      insightConsumed = true;
    }
    return {
      greeting: greet(now),
      summary,
      cards: base.cards,
      priorities: base.priorities,
      alerts: base.alerts,
      opportunities: base.opportunities,
      suggestion,
    };
    } finally {
      if (!insightConsumed && insightReservation.ok) await releaseCredits(insightReservation.operationId, "assistant_insights_failed");
    }
  });

const PageSchema = z.object({
  score: z.number().min(0).max(100),
  strengths: z.array(z.string()).max(5),
  improvements: z.array(z.string()).max(5),
  summary: z.string(),
});

export const analyzePublishedSite = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ slug: z.string() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: site, error } = await supabase.from("published_sites").select("id,slug,spec,project_id,created_at,updated_at").eq("slug", data.slug).maybeSingle();
    if (error || !site) throw new Error("Página não encontrada");

    const userId = (context as any).userId ?? null;
    const startedAt = Date.now();
    const basePrompt = `Avalie a página abaixo (estrutura JSON do site Nexora) e devolva um JSON com { "score": 0-100, "strengths": string[] (máx 5), "improvements": string[] (máx 5), "summary": string } em PT-BR. Responda somente o JSON.
${JSON.stringify(site, null, 2)}`;
    const fallback = { score: 0, strengths: [] as string[], improvements: [] as string[], summary: "Análise indisponível no momento." };
    try {
      const { output } = await runWithQualityGate<z.infer<typeof PageSchema>>({
        flow: "site-analysis",
        userId: userId ?? "",
        maxAttempts: 2,
        minScore: 70,
        generate: async (_a, prev) => {
          const retry = prev ? `\n[Corrija: ${prev.report.issues.map((i) => i.message).slice(0, 3).join("; ")}]` : "";
          const { text } = await aiGateway.generate({
            userId,
            taskType: "medium",
            ruleCategory: "brain:messages",
            request: { prompt: basePrompt + retry },
          });
          try {
            const raw = text.match(/\{[\s\S]*\}/)?.[0] ?? text;
            return PageSchema.parse(JSON.parse(raw));
          } catch {
            return { score: 0, strengths: [], improvements: [], summary: "" };
          }
        },
        evaluate: (o) => evaluateFinanceResponse(o),
        meta: { area: "site-analysis", slug: data.slug },
      });
      return output;
    } catch (err) {
      const reason = err instanceof QualityGateFailure ? "quality_gate_failed" : "gateway_error";
      await logQualityFallback({ flow: "site-analysis", userId: userId ?? "", reason, startedAt, meta: { slug: data.slug } });
      console.error("[analyzePublishedSite] fallback:", (err as Error)?.message);
      return fallback;
    }
  });


export const getAssistantSnapshot = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => buildSnapshot(context.supabase));
