function scopeOk(s) {
    return Boolean(s.projectId && s.organizationId);
}
function stackOf(err) {
    if (err instanceof Error)
        return `${err.name}: ${err.message}\n${err.stack ?? ""}`.trim();
    if (typeof err === "string")
        return err;
    if (err == null)
        return null;
    try {
        return JSON.stringify(err);
    }
    catch {
        return String(err);
    }
}
/** Registra um evento operacional isolado por tenant. */
export async function captureEvent(input) {
    if (!scopeOk(input))
        return;
    const tenantId = input.tenantId ?? input.organizationId;
    await input.supabase.from("saas_observability_events").insert({
        organization_id: input.organizationId,
        project_id: input.projectId,
        tenant_id: tenantId,
        event_type: input.eventType,
        severity: input.severity ?? (input.eventType === "error" ? "error" : "info"),
        source: input.source ?? "runtime",
        message: input.message.slice(0, 2000),
        metadata: (input.metadata ?? {}),
        runtime_trace_id: input.runtimeTraceId ?? null,
        actor_id: input.actorId ?? null,
    });
}
/** Registra um erro (error log + evento de observabilidade). */
export async function captureError(input) {
    if (!scopeOk(input))
        return;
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
        metadata: (input.metadata ?? {}),
    });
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
export async function capturePerformance(scope, metrics, runtimeTraceId) {
    await captureEvent({
        ...scope,
        eventType: "performance",
        severity: metrics.success ? "info" : "warning",
        source: "business-runtime",
        message: `runtime_execution duration=${metrics.duration}ms rules=${metrics.rulesEvaluated} sideEffects=${metrics.sideEffectsExecuted}`,
        metadata: metrics,
        runtimeTraceId,
    });
}
/** C2.9 — avalia regras de alerta contra a janela recente de erros. */
export async function evaluateAlertRules(args) {
    const { supabase, organizationId, projectId } = args;
    const { data: rules } = await supabase
        .from("saas_alert_rules")
        .select("id, name, kind, threshold, window_minutes, enabled, project_id")
        .eq("organization_id", organizationId)
        .eq("enabled", true);
    const list = (rules ?? []);
    const out = [];
    for (const r of list) {
        if (r.project_id && r.project_id !== projectId)
            continue;
        const since = new Date(Date.now() - r.window_minutes * 60000).toISOString();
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
                .update({ last_triggered_at: new Date().toISOString() })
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
