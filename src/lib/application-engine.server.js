import { runApplicationSpecification } from "./application-spec.server";
import { buildApplicationBackend } from "./application-backend-engine.server";
import { ApplicationDatabasePolicy } from "./application-database-policy.server";
import { composeUI } from "./ui-composer.server";
import { runApplicationQualityGate } from "./application-quality-gate.server";
import { runApplicationBuild } from "./application-build-orchestrator.server";
import { runApplicationDeployment } from "./application-deployment-pipeline.server";
import { enqueueJob } from "./job-queue.server";
/**
 * NEXORA — APPLICATION ENGINE PIPELINE (Fase 9).
 * Orquestrador central da materialização de aplicativos puros.
 */
export async function runApplicationPipeline(prompt, specIn = {}) {
    const stages = [];
    const push = (stage, ok, notes) => {
        stages.push({ stage, ok, notes });
    };
    // 1. SPECIFICATION (PURE APPLICATION)
    let appSpec;
    try {
        appSpec = await runApplicationSpecification(prompt, specIn);
        push("specification", true, [`name=${appSpec.appName}`, `entities=${appSpec.entities.length}`]);
    }
    catch (e) {
        push("specification", false, [`falha na especificação: ${e.message}`]);
        throw e;
    }
    // 2. DATABASE POLICY (RLS & TABLES)
    const db = ApplicationDatabasePolicy(appSpec);
    push("database_policy", true, [`tables=${db.tables.length}`, `multiTenant=${db.multiTenant}`]);
    // 3. BACKEND ENGINE (SERVER FUNCTIONS)
    const backend = buildApplicationBackend(appSpec);
    push("backend_engine", true, [`functions=${backend.serverFunctions.length}`, `api=${backend.apiRoutes.length}`]);
    // 4. UI COMPOSITION (FRONTEND)
    let coreSpec = {};
    let ui = { screens: [], navigation: [] };
    let coreOk = true;
    try {
        const frontendManifest = {
            appName: appSpec.appName,
            screens: appSpec.screens,
            navigation: appSpec.navigation,
            theme: appSpec.designSystem.theme,
            meta: { origin: "business_runtime", purity: "high" }
        };
        const finalSpecForComposition = {
            ...specIn,
            appName: appSpec.appName,
            entities: appSpec.entities,
            frontend: frontendManifest,
            projectIntent: "application",
            intent: "application"
        };
        // Composição de UI via canal oficial.
        const composed = await composeUI(finalSpecForComposition, "application", undefined, "default");
        // Normalização rigorosa do contrato de UI para evitar erros de propriedade ausente (ex: route)
        const rawPages = composed?.blueprint?.pages || composed?.screens || [];
        const normalizedScreens = rawPages.map((p) => ({
            ...p,
            route: p.route || p.slug || (p.path ? (p.path.startsWith('/') ? p.path : '/' + p.path) : undefined)
        })).filter((p) => p.route !== undefined);
        ui = {
            screens: normalizedScreens,
            navigation: composed?.blueprint?.navigation || composed?.navigation || [],
            ...composed
        };
        coreSpec = {
            ...finalSpecForComposition,
            ...composed,
            applicationBackend: backend,
            applicationDatabase: db,
            entities: appSpec.entities,
            blueprint: {
                ...composed?.blueprint || {},
                pages: normalizedScreens
            }
        };
        push("system_spec", true, ["materialização pura (bypass SaaS)"]);
    }
    catch (e) {
        coreOk = false;
        push("system_spec", false, [`falha na materialização: ${e.message}`]);
    }
    push("functional_verification", coreOk, [coreOk ? "artefatos materializados" : "materialização incompleta"]);
    // 5. QUALITY GATE
    const quality = runApplicationQualityGate({ spec: appSpec, db, ui, backend });
    const { auditProjectContamination } = await import("./project-context-contamination-auditor.server");
    const contaminationCheck = await auditProjectContamination("application", specIn);
    if (contaminationCheck.level === "CONTAMINATED") {
        quality.ok = false;
        quality.errors.push(`PURITY_VIOLATION: ${contaminationCheck.explanation}`);
    }
    push("quality_gate", quality.ok, [...quality.errors, ...quality.warnings, `checks=${quality.checks.length}`]);
    const build = runApplicationBuild({ ui, db });
    push("build", build.ok, [...build.errors, ...build.repairs, `routes=${build.routes.length}`]);
    const deployment = runApplicationDeployment({ build, quality, version: specIn["version"] ?? 1 });
    push("delivery", deployment.status === "DEPLOYED", [deployment.status, deployment.reason ?? "ok"]);
    // 6. BACKGROUND DEEP AUDIT
    const projectId = specIn["projectId"] ?? "unknown";
    if (projectId !== "unknown" && projectId !== "test") {
        void enqueueJob({
            tenantId: "system",
            projectId,
            type: "ai_batch",
            priority: "BACKGROUND",
            payload: { action: "DEEP_AUDIT", appSpec, db, ui, backend }
        }).catch(() => { });
    }
    const errors = [...quality.errors, ...build.errors, ...(coreOk ? [] : ["CORE_COMPOSITION_FAILED"])];
    const ok = errors.length === 0;
    const reports = [
        ...stages.map((s) => ({ agent: "orchestrator", ok: s.ok, notes: [`${s.stage}: ${s.notes.join(" | ")}`] })),
    ];
    return {
        status: ok ? "APPROVED" : "BLOCK_DELIVERY",
        ...(ok ? {} : { errorCode: "APPLICATION_DELIVERY_BLOCKED" }),
        intent: "application",
        strategy: {
            objective: `Entregar o aplicativo ${appSpec.appName}.`,
            users: appSpec.targetUsers,
            problem: appSpec.description,
            coreFeatures: appSpec.features,
            initialScope: appSpec.modules,
        },
        blueprint: {
            publicPages: [],
            internalPages: ui.screens.map((s) => s.route),
            entities: appSpec.entities.map((e) => e.name),
            modules: appSpec.modules,
            permissions: appSpec.permissions,
            userFlows: appSpec.features,
        },
        spec: coreSpec,
        reports,
        gate: { ok, errors },
        stages,
        application: { spec: appSpec, quality, interviewExecuted: false, engine: "ApplicationEngine" },
        applicationTraceId: "dummy-trace-id"
    };
}
export const ApplicationEngine = { runApplicationPipeline };
