/**
 * C2.1/C2.2 — SaaS Observability Core.
 *
 * Autoridade única de observabilidade dos SaaS gerados:
 * eventos operacionais (`saas_observability_events`) e erros
 * (`saas_error_logs`), sempre isolados por tenant/organização.
 *
 * Nenhum `console.error` / `console.warn` deve permanecer em código de
 * Runtime/Adapter: usar `observability.captureError()`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export type ObservabilitySeverity = "debug" | "info" | "warning" | "error" | "critical";
export type ObservabilityEventType =
  | "error"
  | "warning"
  | "info"
  | "security"
  | "performance"
  | "deployment";

export type ObservabilityScope = {
  supabase: SupabaseClient;
  projectId: string;
  organizationId: string;
  tenantId?: string;
  actorId?: string | null;
};

export type CaptureEventInput = ObservabilityScope & {
  eventType: ObservabilityEventType;
  severity?: ObservabilitySeverity;
  source?: string;
  message: string;
  metadata?: Record<string, unknown>;
  runtimeTraceId?: string | null;
};

export type CaptureErrorInput = ObservabilityScope & {
  errorCode: string;
  error?: unknown;
  component?: string;
  route?: string;
  runtimeTraceId?: string | null;
  metadata?: Record<string, unknown>;
};

function scopeOk(s: { projectId?: string; organizationId?: string }): boolean {
  return Boolean(s.projectId && s.organizationId);
}

function stackOf(err: unknown): string | null {
  if (err instanceof Error) return `${err.name}: ${err.message}\n${err.stack ?? ""}`.trim();
  if (typeof err === "string") return err;
  if (err == null) return null;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

/** Registra um evento operacional isolado por tenant. */
export async function captureEvent(input: CaptureEventInput): Promise<void> {
  if (!scopeOk(input)) return;
  const tenantId = input.tenantId ?? input.organizationId;
  await input.supabase.from("saas_observability_events").insert({
    organization_id: input.organizationId,
    project_id: input.projectId,
    tenant_id: tenantId,
    event_type: input.eventType,
    severity: input.severity ?? (input.eventType === "error" ? "error" : "info"),
    source: input.source ?? "runtime",
    message: input.message.slice(0, 2000),
    metadata: (input.metadata ?? {}) as never,
    runtime_trace_id: input.runtimeTraceId ?? null,
    actor_id: input.actorId ?? null,
  } as never);
}

/** Registra um erro (error log + evento de observabilidade). */
export async function captureError(input: CaptureErrorInput): Promise<void> {
  if (!scopeOk(input)) return;
  const tenantId = input.tenantId ?? input.organizationId;
  const stack = stackOf(input.error);
  await input.supabase.from("saas_error_logs").insert({
    organization_id: input.organizationId,
    project_id: input.projectId,
    tenant_id: tenantId,
    error_code: input.errorCode,
    stack,
    component: input.component ?? null,
    route: input.route ?? null,
    runtime_trace_id: input.runtimeTraceId ?? null,
    metadata: (input.metadata ?? {}) as never,
  } as never);
  await captureEvent({
    supabase: input.supabase,
    projectId: input.projectId,
    organizationId: input.organizationId,
    tenantId,
    actorId: input.actorId ?? null,
    eventType: "error",
    severity: "error",
    source: input.component ?? "runtime",
    message: `${input.errorCode}${stack ? `: ${stack.split("\n")[0]}` : ""}`,
    metadata: { ...(input.metadata ?? {}), route: input.route ?? null },
    runtimeTraceId: input.runtimeTraceId ?? null,
  });
}

/** Registra métricas de execução do Runtime (C2.4). */
export async function capturePerformance(
  scope: ObservabilityScope,
  metrics: {
    duration: number;
    rulesEvaluated: number;
    sideEffectsExecuted: number;
    rollbackTriggered: boolean;
    success: boolean;
  },
  runtimeTraceId?: string | null,
): Promise<void> {
  await captureEvent({
    ...scope,
    eventType: "performance",
    severity: metrics.success ? "info" : "warning",
    source: "business-runtime",
    message: `runtime_execution duration=${metrics.duration}ms rules=${metrics.rulesEvaluated} sideEffects=${metrics.sideEffectsExecuted}`,
    metadata: metrics as unknown as Record<string, unknown>,
    runtimeTraceId,
  });
}

/** C2.9 — avalia regras de alerta contra a janela recente de erros. */
export async function evaluateAlertRules(args: {
  supabase: SupabaseClient;
  organizationId: string;
  projectId: string;
}): Promise<Array<{ ruleId: string; name: string; triggered: boolean; count: number }>> {
  const { supabase, organizationId, projectId } = args;
  const { data: rules } = await supabase
    .from("saas_alert_rules")
    .select("id, name, kind, threshold, window_minutes, enabled, project_id")
    .eq("organization_id", organizationId)
    .eq("enabled", true);
  const list = (rules ?? []) as Array<{
    id: string;
    name: string;
    kind: string;
    threshold: number;
    window_minutes: number;
    project_id: string | null;
  }>;
  const out: Array<{ ruleId: string; name: string; triggered: boolean; count: number }> = [];
  for (const r of list) {
    if (r.project_id && r.project_id !== projectId) continue;
    const since = new Date(Date.now() - r.window_minutes * 60_000).toISOString();
    const { count } = await supabase
      .from("saas_observability_events")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .eq("project_id", projectId)
      .eq("severity", r.kind === "security" ? "critical" : "error")
      .gte("created_at", since);
    const total = count ?? 0;
    const triggered = total >= r.threshold;
    if (triggered) {
      await supabase
        .from("saas_alert_rules")
        .update({ last_triggered_at: new Date().toISOString() } as never)
        .eq("id", r.id);
      await captureEvent({
        supabase,
        projectId,
        organizationId,
        eventType: "warning",
        severity: "warning",
        source: "alerts",
        message: `alerta disparado: ${r.name} (${total}/${r.threshold} em ${r.window_minutes}min)`,
        metadata: { ruleId: r.id, count: total },
      });
    }
    out.push({ ruleId: r.id, name: r.name, triggered, count: total });
  }
  return out;
}

export const observability = { captureEvent, captureError, capturePerformance, evaluateAlertRules };
