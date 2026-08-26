/**
 * NEXORA — FASE 3 · blocos 61-63, 69
 * GitHub/Export · Webhook Manager · Automation Brain · Integration Brain.
 *
 * Entregas de webhook são assinadas (HMAC-SHA256) e registradas com retry
 * real; automações executam ações reais já existentes no sistema.
 */
import type { Db } from "./types";
import { createHmac } from "crypto";
import { loadVersionEvidence } from "./audit-brains.server";
import * as domain from "./domain-brains.server";

/** 61 — GITHUB / EXPORT BRAIN: estado real da exportação, sem promessa falsa. */
export async function describeExportTargets(db: Db, projectId: string) {
  const ev = await loadVersionEvidence(db, projectId);
  const { data: versions } = await db
    .from("ai_builder_versions")
    .select("id,version_number,created_at")
    .eq("project_id", projectId)
    .order("version_number", { ascending: false })
    .limit(20);

  const { data: integrations } = await db
    .from("ads_connections")
    .select("provider,status")
    .limit(50);

  const github = (integrations ?? []).find((i: any) => /github/i.test(i.provider ?? ""));

  return {
    exportable: !!ev.html,
    bytes: ev.bytes,
    versions: (versions ?? []).map((v: any) => ({ id: v.id, version: v.version_number, createdAt: v.created_at })),
    github: github
      ? { connected: github.status === "connected", provider: github.provider, detail: `conexão ${github.status}` }
      : { connected: false, provider: "github", detail: "nenhuma conexão GitHub registrada — exportação disponível por download da versão" },
    supported: {
      download: !!ev.html,
      sync: false,
      commits: false,
      branches: false,
      conflicts: false,
    },
  };
}

/** Serializa a versão corrente para exportação (conteúdo real, sem placeholder). */
export async function exportProjectArtifact(db: Db, projectId: string) {
  const ev = await loadVersionEvidence(db, projectId);
  if (!ev.html) throw new Error("NOTHING_TO_EXPORT: projeto sem versão gerada");
  return { filename: `nexora-${projectId}.html`, contentType: "text/html", bytes: ev.bytes, content: ev.html };
}

// ── 62 — WEBHOOK MANAGER ───────────────────────────────────────────────────

export type WebhookInput = { projectId?: string | null; name: string; url: string; events: string[]; maxRetries?: number };

export async function createWebhook(db: Db, userId: string, input: WebhookInput) {
  let parsed: URL;
  try {
    parsed = new URL(input.url);
  } catch {
    throw new Error("INVALID_URL");
  }
  if (parsed.protocol !== "https:") throw new Error("INSECURE_URL: apenas https é aceito");
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(parsed.hostname)) throw new Error("BLOCKED_HOST: destino interno não permitido");

  const { data, error } = await db
    .from("project_webhooks")
    .insert({
      user_id: userId,
      project_id: input.projectId ?? null,
      name: input.name,
      url: input.url,
      events: input.events,
      max_retries: input.maxRetries ?? 3,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function listWebhooks(db: Db, userId: string) {
  const { data } = await db.from("project_webhooks").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  // O segredo nunca sai inteiro para o cliente.
  return (data ?? []).map((w: any) => ({ ...w, secret: `${String(w.secret).slice(0, 6)}…` }));
}

export async function listWebhookDeliveries(db: Db, userId: string, webhookId: string) {
  const { data } = await db
    .from("project_webhook_deliveries")
    .select("*")
    .eq("user_id", userId)
    .eq("webhook_id", webhookId)
    .order("created_at", { ascending: false })
    .limit(100);
  return data ?? [];
}

export async function setWebhookEnabled(db: Db, userId: string, id: string, enabled: boolean) {
  const { data } = await db.from("project_webhooks").update({ enabled }).eq("id", id).eq("user_id", userId).select("*").maybeSingle();
  if (!data) throw new Error("WEBHOOK_NOT_FOUND");
  return data;
}

/** Dispara um evento para todos os webhooks inscritos, com retry e log real. */
export async function dispatchWebhookEvent(db: Db, userId: string, event: string, payload: Record<string, unknown>) {
  const { data: hooks } = await db.from("project_webhooks").select("*").eq("user_id", userId).eq("enabled", true);
  const targets = (hooks ?? []).filter((h: any) => (h.events ?? []).includes(event) || (h.events ?? []).includes("*"));
  const results: Array<{ webhookId: string; delivered: boolean; attempts: number; detail: string }> = [];

  for (const hook of targets) {
    const body = JSON.stringify({ event, at: new Date().toISOString(), data: payload });
    const signature = createHmac("sha256", String(hook.secret)).update(body).digest("hex");
    let delivered = false;
    let attempt = 0;
    let detail = "";

    while (attempt < Math.max(1, hook.max_retries ?? 3) && !delivered) {
      attempt += 1;
      const started = Date.now();
      let httpStatus: number | null = null;
      let error: string | null = null;
      try {
        const res = await fetch(hook.url, {
          method: "POST",
          headers: { "content-type": "application/json", "x-nexora-event": event, "x-nexora-signature": signature },
          body,
        });
        httpStatus = res.status;
        delivered = res.ok;
        detail = `HTTP ${res.status}`;
      } catch (e) {
        error = (e as Error).message;
        detail = error;
      }
      await db.from("project_webhook_deliveries").insert({
        user_id: userId,
        webhook_id: hook.id,
        event,
        attempt,
        status: delivered ? "delivered" : "failed",
        http_status: httpStatus,
        duration_ms: Date.now() - started,
        error,
        payload,
      });
      if (!delivered && attempt < (hook.max_retries ?? 3)) await new Promise((r) => setTimeout(r, 300 * attempt));
    }

    await db.from("project_webhooks").update({ last_status: delivered ? "delivered" : "failed", last_delivered_at: new Date().toISOString() }).eq("id", hook.id);
    results.push({ webhookId: hook.id, delivered, attempts: attempt, detail });
  }

  return { event, targets: targets.length, results };
}

// ── 63 — AUTOMATION BRAIN ──────────────────────────────────────────────────

export const AUTOMATION_TRIGGERS = [
  "deploy_succeeded", "deploy_blocked", "quality_gate_failed", "test_failed",
  "regression_detected", "alert_raised", "health_dropped", "domain_failed",
] as const;
export type AutomationTrigger = (typeof AUTOMATION_TRIGGERS)[number];

export type AutomationCondition = { field?: string; op?: "eq" | "lt" | "gt" | "contains"; value?: string | number };
export type AutomationAction =
  | { type: "raise_alert"; severity?: "info" | "warning" | "critical"; title?: string }
  | { type: "webhook"; event: string }
  | { type: "log_decision"; scope?: string }
  | { type: "auto_heal" };

export async function createAutomation(db: Db, userId: string, input: {
  projectId?: string | null; name: string; trigger: AutomationTrigger;
  condition?: AutomationCondition; action: AutomationAction;
}) {
  if (!AUTOMATION_TRIGGERS.includes(input.trigger)) throw new Error("INVALID_TRIGGER");
  const { data, error } = await db.from("project_automations").insert({
    user_id: userId,
    project_id: input.projectId ?? null,
    name: input.name,
    trigger: input.trigger,
    condition: input.condition ?? {},
    action: input.action,
  }).select("*").single();
  if (error) throw new Error(error.message);
  return data;
}

export async function listAutomations(db: Db, userId: string) {
  const { data } = await db.from("project_automations").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  return data ?? [];
}

function matches(condition: AutomationCondition, context: Record<string, any>): boolean {
  if (!condition?.field) return true;
  const actual = context[condition.field];
  switch (condition.op ?? "eq") {
    case "lt": return Number(actual) < Number(condition.value);
    case "gt": return Number(actual) > Number(condition.value);
    case "contains": return String(actual ?? "").toLowerCase().includes(String(condition.value ?? "").toLowerCase());
    default: return String(actual) === String(condition.value);
  }
}

/** Trigger → Condition → Action → Result (ações reais, nunca simuladas). */
export async function runAutomations(db: Db, userId: string, trigger: AutomationTrigger, context: Record<string, any>) {
  const { data: automations } = await db
    .from("project_automations")
    .select("*")
    .eq("user_id", userId)
    .eq("trigger", trigger)
    .eq("enabled", true);

  const executed: Array<{ id: string; matched: boolean; status: string; result: Record<string, unknown> }> = [];

  for (const a of automations ?? []) {
    const matched = matches(a.condition ?? {}, context);
    let status = matched ? "executed" : "skipped";
    let result: Record<string, unknown> = {};

    if (matched) {
      try {
        const action = (a.action ?? {}) as AutomationAction;
        if (action.type === "raise_alert") {
          const { raiseAlert } = await import("./monitoring-brain.server");
          result = await raiseAlert(db, userId, {
            projectId: a.project_id ?? context['projectId'] ?? null,
            kind: `automation:${trigger}`,
            severity: action.severity ?? "warning",
            title: action.title ?? `Automação: ${a.name}`,
            message: JSON.stringify(context).slice(0, 500),
          });
        } else if (action.type === "webhook") {
          result = await dispatchWebhookEvent(db, userId, action.event, { trigger, ...context });
        } else if (action.type === "log_decision" && (a.project_id ?? context['projectId'])) {
          const { logDecision } = await import("./knowledge-brain.server");
          result = await logDecision(db, userId, {
            projectId: a.project_id ?? context['projectId'],
            scope: action.scope ?? "automation",
            decision: `Automação '${a.name}' disparada por ${trigger}`,
            rationale: JSON.stringify(context).slice(0, 800),
            decidedBy: "automation",
          });
        } else if (action.type === "auto_heal" && (a.project_id ?? context['projectId'])) {
          const { autoHeal } = await import("./monitoring-brain.server");
          result = await autoHeal(db, a.project_id ?? context['projectId'], userId) as any;
        } else {
          status = "failed";
          result = { error: "ação sem alvo válido" };
        }
      } catch (e) {
        status = "failed";
        result = { error: (e as Error).message };
      }
    }

    await db.from("project_automation_runs").insert({ user_id: userId, automation_id: a.id, trigger, matched, status, result });
    if (matched) await db.from("project_automations").update({ last_run_at: new Date().toISOString() }).eq("id", a.id);
    executed.push({ id: a.id, matched, status, result });
  }

  return { trigger, evaluated: (automations ?? []).length, executed };
}

// ── 69 — INTEGRATION BRAIN ────────────────────────────────────────────────

export const INTEGRATION_FLOW = ["CONNECT", "CONFIGURE", "TEST", "MONITOR", "RECONNECT"] as const;

export async function integrationOverview(db: Db, userId: string, projectId: string) {
  const report = await domain.analyzeIntegrations(db, projectId);
  const [{ data: ads }, { data: banks }, { data: gateways }, { data: hooks }] = await Promise.all([
    db.from("ads_connections").select("provider,status,updated_at").limit(50),
    db.from("bank_connections").select("provider,last_synced_at,updated_at").eq("user_id", userId).limit(50),
    db.from("payment_gateways").select("provider,status,updated_at").eq("user_id", userId).limit(50),
    db.from("project_webhooks").select("name,enabled,last_status,last_delivered_at").eq("user_id", userId).limit(50),
  ]);

  const stageOf = (status?: string) =>
    status === "connected" || status === "active" ? "MONITOR" : status === "error" || status === "revoked" ? "RECONNECT" : "CONFIGURE";

  const items = [
    ...(ads ?? []).map((x: any) => ({ kind: "ads", provider: x.provider, status: x.status, stage: stageOf(x.status), updatedAt: x.updated_at })),
    ...(banks ?? []).map((x: any) => {
      const status = x.last_synced_at ? "connected" : "configure";
      return { kind: "bank", provider: x.provider, status, stage: stageOf(status), updatedAt: x.updated_at };
    }),
    ...(gateways ?? []).map((x: any) => ({ kind: "payment", provider: x.provider, status: x.status, stage: stageOf(x.status), updatedAt: x.updated_at })),
    ...(hooks ?? []).map((x: any) => ({ kind: "webhook", provider: x.name, status: x.enabled ? (x.last_status ?? "idle") : "disabled", stage: x.enabled ? "MONITOR" : "CONFIGURE", updatedAt: x.last_delivered_at })),
  ];

  return { flow: INTEGRATION_FLOW, items, projectFindings: report.findings, unavailable: report.unavailable };
}

export const EcosystemBrain = {
  describeExportTargets, exportProjectArtifact,
  createWebhook, listWebhooks, listWebhookDeliveries, setWebhookEnabled, dispatchWebhookEvent,
  createAutomation, listAutomations, runAutomations,
  integrationOverview,
};
