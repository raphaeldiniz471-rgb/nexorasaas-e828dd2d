/**
 * NEXORA — FASE 3 · blocos 70-74
 * Cost · Credit · Billing · Abuse Protection · Analytics.
 *
 * PRESERVA os sistemas existentes (`nexora_credits`, `nexora_credit_ledger`,
 * `resource_usage`, `plans`, `payment_subscriptions`) — apenas lê e consolida.
 * Nenhuma regra de cobrança é alterada aqui.
 */
import type { Db } from "./types";

const since = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();

/** 70 — COST BRAIN: custo real medido, por origem. */
export async function measureCosts(db: Db, userId: string, days = 30) {
  const from = since(days);

  const [{ data: ai }, { data: ledger }, { data: creative }, { data: apiCalls }, { data: usage }] = await Promise.all([
    db.from("nexora_ai_cost_tracking").select("flow,brain,model,tokens_input,tokens_output,estimated_cost,created_at").gte("created_at", from).limit(5000),
    db.from("nexora_credit_ledger").select("delta,kind,project_id,created_at").eq("user_id", userId).gte("created_at", from).limit(5000),
    db.from("nexora_creative_jobs").select("cost,media_type,status,created_at").eq("user_id", userId).gte("created_at", from).limit(2000),
    db.from("nexora_public_api_calls").select("credits_used,latency_ms,created_at").eq("user_id", userId).gte("created_at", from).limit(5000),
    db.from("resource_usage").select("resource_key,used_count,total_limit,cycle_end_at").eq("user_id", userId).limit(200),
  ]);

  const tokensIn = (ai ?? []).reduce((a: number, r: any) => a + (r.tokens_input ?? 0), 0);
  const tokensOut = (ai ?? []).reduce((a: number, r: any) => a + (r.tokens_output ?? 0), 0);
  const aiCost = (ai ?? []).reduce((a: number, r: any) => a + Number(r.estimated_cost ?? 0), 0);

  const consumed = (ledger ?? []).filter((l: any) => l.delta < 0);
  const creditsSpent = consumed.reduce((a: number, l: any) => a + Math.abs(l.delta), 0);
  const byKind: Record<string, number> = {};
  for (const l of consumed) byKind[l.kind ?? "outros"] = (byKind[l.kind ?? "outros"] ?? 0) + Math.abs(l.delta);

  const creativeCost = (creative ?? []).reduce((a: number, c: any) => a + Number(c.cost ?? 0), 0);
  const apiCredits = (apiCalls ?? []).reduce((a: number, c: any) => a + (c.credits_used ?? 0), 0);

  return {
    windowDays: days,
    ai: { calls: (ai ?? []).length, tokensIn, tokensOut, estimatedCostUsd: Number(aiCost.toFixed(4)), measured: (ai ?? []).length > 0 },
    credits: { spent: creditsSpent, byKind, measured: consumed.length > 0 },
    creative: { jobs: (creative ?? []).length, credits: creativeCost },
    publicApi: { calls: (apiCalls ?? []).length, credits: apiCredits },
    resources: (usage ?? []).map((u: any) => ({ key: u.resource_key, used: u.used_count, limit: u.total_limit, cycleEndsAt: u.cycle_end_at })),
    unmeasured: (ai ?? []).length ? [] : ["custo de IA: nenhum registro no período"],
  };
}

/** 71 — CREDIT BRAIN: leitura do sistema de créditos existente (não altera). */
export async function creditStatus(db: Db, userId: string) {
  const [{ data: credits }, { data: ledger }, { data: unlimited }] = await Promise.all([
    db.from("nexora_credits").select("daily_balance,bonus_balance,daily_reset_at,updated_at").eq("user_id", userId).maybeSingle(),
    db.from("nexora_credit_ledger").select("delta,kind,description,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(50),
    db.rpc!("nexora_is_unlimited", { _user_id: userId }),
  ]);

  const balance = (credits?.daily_balance ?? 0) + (credits?.bonus_balance ?? 0);
  return {
    unlimited: unlimited === true,
    daily: credits?.daily_balance ?? 0,
    bonus: credits?.bonus_balance ?? 0,
    total: balance,
    resetsAt: credits?.daily_reset_at ?? null,
    recent: ledger ?? [],
    exhausted: unlimited !== true && balance <= 0,
  };
}

/** 72 — BILLING BRAIN: consolida plano, assinatura e limites (somente leitura). */
export async function billingOverview(db: Db, userId: string) {
  const [{ data: profile }, { data: plans }, { data: subs }, { data: purchases }] = await Promise.all([
    db.from("profiles").select("plan,updated_at").eq("id", userId).maybeSingle(),
    db.from("plans").select("slug,name,limits,features,price_cents,status").eq("status", "active"),
    db.from("payment_subscriptions").select("plan_name,status,amount,gateway,next_charge_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(10),
    db.from("nexora_credit_purchases").select("status,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(10),
  ]);

  const current = (plans ?? []).find((p: any) => p.slug === profile?.plan) ?? null;
  const active = (subs ?? []).find((s: any) => s.status === "active") ?? null;

  return {
    plan: profile?.plan ?? "free",
    planDetail: current,
    subscription: active,
    subscriptions: subs ?? [],
    purchases: purchases ?? [],
    availablePlans: (plans ?? []).map((p: any) => ({ slug: p.slug, name: p.name, priceCents: p.price_cents, limits: p.limits, features: p.features })),
    actions: {
      upgrade: (plans ?? []).filter((p: any) => (p.price_cents ?? 0) > (current?.price_cents ?? 0)).map((p: any) => p.slug),
      downgrade: (plans ?? []).filter((p: any) => (p.price_cents ?? 0) < (current?.price_cents ?? 0)).map((p: any) => p.slug),
      cancel: !!active,
    },
  };
}

export type AbuseSignal = { area: string; level: "ok" | "suspicious" | "abusive"; detail: string; count: number };

/** 73 — ABUSE PROTECTION: detecção por consumo real nas janelas recentes. */
export async function detectAbuse(db: Db, userId: string) {
  const hour = since(1 / 24);
  const day = since(1);

  const [{ data: apiHour }, { data: jobsHour }, { data: pipelinesHour }, { data: ledgerDay }, { data: failedApi }] = await Promise.all([
    db.from("nexora_public_api_calls").select("id").eq("user_id", userId).gte("created_at", hour).limit(2000),
    db.from("nexora_creative_jobs").select("id,status").eq("user_id", userId).gte("created_at", hour).limit(2000),
    db.from("nexora_pipeline_executions").select("id,status").eq("user_id", userId).gte("created_at", hour).limit(2000),
    db.from("nexora_credit_ledger").select("delta").eq("user_id", userId).gte("created_at", day).limit(5000),
    db.from("nexora_public_api_calls").select("id").eq("user_id", userId).gte("created_at", hour).gte("status_code", 400).limit(2000),
  ]);

  const spentDay = (ledgerDay ?? []).filter((l: any) => l.delta < 0).reduce((a: number, l: any) => a + Math.abs(l.delta), 0);
  const level = (n: number, warn: number, bad: number): AbuseSignal["level"] => (n >= bad ? "abusive" : n >= warn ? "suspicious" : "ok");

  const signals: AbuseSignal[] = [
    { area: "public_api", count: (apiHour ?? []).length, level: level((apiHour ?? []).length, 300, 1000), detail: "chamadas de API pública na última hora" },
    { area: "api_errors", count: (failedApi ?? []).length, level: level((failedApi ?? []).length, 50, 200), detail: "respostas 4xx/5xx na última hora (possível brute force)" },
    { area: "generation", count: (jobsHour ?? []).length, level: level((jobsHour ?? []).length, 40, 120), detail: "gerações criativas na última hora" },
    { area: "pipeline", count: (pipelinesHour ?? []).length, level: level((pipelinesHour ?? []).length, 30, 100), detail: "execuções de pipeline na última hora" },
    { area: "credits", count: spentDay, level: level(spentDay, 2000, 8000), detail: "créditos consumidos em 24h" },
  ];

  const worst = signals.some((s) => s.level === "abusive") ? "abusive" : signals.some((s) => s.level === "suspicious") ? "suspicious" : "ok";
  if (worst !== "ok") {
    const { raiseAlert } = await import("./monitoring-brain.server");
    await raiseAlert(db, userId, {
      projectId: null,
      kind: "abuse",
      severity: worst === "abusive" ? "critical" : "warning",
      title: `Consumo anormal detectado (${worst})`,
      message: signals.filter((s) => s.level !== "ok").map((s) => `${s.area}=${s.count}`).join(" · "),
      detail: { signals },
    });
  }

  return { verdict: worst, signals, recommendation: worst === "abusive" ? "aplicar rate limit e revisar chaves de API" : worst === "suspicious" ? "monitorar" : "nenhuma ação necessária" };
}

/** 74 — ANALYTICS BRAIN: métricas reais já persistidas (sem inventar sessões). */
export async function projectAnalytics(db: Db, userId: string, projectId: string, days = 30) {
  const from = since(days);
  const [{ data: checks }, { data: versions }, { data: tests }, { data: alerts }, { data: leads }, { data: pipelines }] = await Promise.all([
    db.from("project_monitoring_checks").select("status,latency_ms,http_status,health_score,created_at").eq("project_id", projectId).gte("created_at", from).limit(2000),
    db.from("ai_builder_versions").select("id,created_at").eq("project_id", projectId).gte("created_at", from).limit(500),
    db.from("project_test_runs").select("status,result,created_at").eq("project_id", projectId).gte("created_at", from).limit(500),
    db.from("project_alerts").select("severity,status,created_at").eq("project_id", projectId).gte("created_at", from).limit(500),
    db.from("landing_leads").select("id,created_at").gte("created_at", from).limit(2000),
    db.from("nexora_pipeline_executions").select("status,duration_ms,created_at").eq("user_id", userId).gte("created_at", from).limit(2000),
  ]);

  const latencies = (checks ?? []).map((c: any) => c.latency_ms).filter((n: any) => typeof n === "number");
  const avg = (arr: number[]) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null);
  const errors = (checks ?? []).filter((c: any) => c.status === "down").length;

  return {
    windowDays: days,
    availability: {
      checks: (checks ?? []).length,
      downEvents: errors,
      uptimePct: (checks ?? []).length ? Math.round((1 - errors / (checks ?? []).length) * 100) : null,
      avgLatencyMs: avg(latencies),
      lastHealthScore: (checks ?? []).find((c: any) => c.health_score != null)?.health_score ?? null,
    },
    build: { versions: (versions ?? []).length, pipelines: (pipelines ?? []).length, avgPipelineMs: avg((pipelines ?? []).map((p: any) => p.duration_ms).filter(Boolean)) },
    quality: {
      runs: (tests ?? []).length,
      passed: (tests ?? []).reduce((a: number, t: any) => a + Number(t.result?.passed ?? (t.status === "passed" ? 1 : 0)), 0),
      failed: (tests ?? []).reduce((a: number, t: any) => a + Number(t.result?.failed ?? (t.status === "failed" ? 1 : 0)), 0),
    },
    alerts: { total: (alerts ?? []).length, open: (alerts ?? []).filter((a: any) => a.status === "open").length, critical: (alerts ?? []).filter((a: any) => a.severity === "critical").length },
    conversion: { leads: (leads ?? []).length, measured: (leads ?? []).length > 0 },
    unmeasured: [
      ...((checks ?? []).length ? [] : ["disponibilidade: sem verificações de monitoramento no período"]),
      "sessões e page views: exigem instrumentação no site publicado",
    ],
  };
}

export const EconomicsBrain = { measureCosts, creditStatus, billingOverview, detectAbuse, projectAnalytics };
