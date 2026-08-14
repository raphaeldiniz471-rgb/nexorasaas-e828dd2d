import { captureEvent } from "./saas-observability.server";
export async function runSaasHealthCheck(args) {
    const { supabase, projectId } = args;
    const startedAt = Date.now();
    const checks = [];
    const add = (area, ok, detail) => checks.push({ area, ok, detail });
    // 1) Banco acessível
    let databaseStatus = "healthy";
    const { error: dbErr } = await supabase
        .from("saas_entity_defs")
        .select("id", { count: "exact", head: true })
        .eq("project_id", projectId);
    if (dbErr) {
        databaseStatus = "down";
        add("database", false, dbErr.message);
    }
    else {
        add("database", true);
    }
    // 2) Tenant isolado (organização principal provisionada)
    const { data: org } = await supabase
        .from("organizations")
        .select("id")
        .eq("project_id", projectId)
        .eq("is_primary", true)
        .maybeSingle();
    const organizationId = args.organizationId ?? org?.id;
    add("tenant_isolated", Boolean(organizationId), organizationId ? undefined : "organização principal ausente");
    // 3) Runtime carregando com regras reais
    let runtimeStatus = "healthy";
    let ruleCount = 0;
    try {
        const { loadBusinessRuntime } = await import("./business-runtime-factory.server");
        const loaded = await loadBusinessRuntime({ supabase, projectId });
        ruleCount = loaded.runtime.ruleCount;
        if (!ruleCount) {
            runtimeStatus = "degraded";
            add("runtime_rules", false, "runtime sem ExecutableRule[]");
        }
        else {
            add("runtime_rules", true, `rules=${ruleCount}`);
        }
        add("runtime", true, loaded.runtime.signature);
    }
    catch (e) {
        runtimeStatus = "down";
        add("runtime", false, e.message);
    }
    // 4) Frontend/último deploy válido
    let frontendStatus = "healthy";
    const { data: dep } = await supabase
        .from("saas_deployments")
        .select("status, version, release_id")
        .eq("project_id", projectId)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle();
    const lastDeploy = dep;
    if (!lastDeploy) {
        frontendStatus = "degraded";
        add("last_deploy", false, "nenhum release registrado");
    }
    else if (lastDeploy.status === "failed") {
        frontendStatus = "down";
        add("last_deploy", false, `release ${lastDeploy.release_id} falhou`);
    }
    else {
        add("last_deploy", true, `${lastDeploy.release_id} (${lastDeploy.status})`);
    }
    const latency = Date.now() - startedAt;
    const worst = [databaseStatus, runtimeStatus, frontendStatus];
    const status = worst.includes("down")
        ? "down"
        : worst.includes("degraded") || checks.some((c) => !c.ok)
            ? "degraded"
            : "healthy";
    const lastCheck = new Date().toISOString();
    const report = {
        ok: status === "healthy",
        status,
        databaseStatus,
        runtimeStatus,
        frontendStatus,
        latency,
        checks,
        lastCheck,
    };
    if (args.persist !== false && organizationId) {
        await supabase.from("saas_health_checks").insert({
            project_id: projectId,
            organization_id: organizationId,
            status,
            database_status: databaseStatus,
            runtime_status: runtimeStatus,
            frontend_status: frontendStatus,
            details: { checks, ruleCount },
            latency,
            last_check: lastCheck,
        });
        await captureEvent({
            supabase,
            projectId,
            organizationId,
            eventType: status === "healthy" ? "info" : "warning",
            severity: status === "down" ? "critical" : status === "degraded" ? "warning" : "info",
            source: "health-check",
            message: `health_check=${status} latency=${latency}ms`,
            metadata: { checks },
        });
    }
    return report;
}
