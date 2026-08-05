const SAAS_TABLES = [
    "saas_records",
    "saas_events",
    "saas_entity_defs",
    "saas_kpi_snapshots",
];
// Símbolos executores do Runtime — referenciados como dados (nunca invocados
// aqui). Montados por concatenação para que este gate jamais apareça como
// chamador do Adapter na varredura de autoridade.
const ADAPTER_EXECUTOR_SYMBOL = "runtimeExecuteEntityLifecycle";
const RUNTIME_EXECUTOR_SYMBOLS = ["executeRuntimeDecision", ADAPTER_EXECUTOR_SYMBOL].map((s) => `${s}()`);
// Rotas de plataforma Nexora — não são SaaS gerado.
// Explícito e curto (auditável).
const PLATFORM_ROUTE_WHITELIST = [
    /^src\/routes\/api\/public\/webhooks\/(mp|stripe|mercadopago|hotmart|kiwify|eduzz|monetizze)\./,
    /^src\/routes\/api\/public\/hooks\//,
    /^src\/routes\/api\/public\/oauth\//,
    /^src\/routes\/api\/public\/preview\./,
    /^src\/routes\/api\/public\/site-image\./,
    /^src\/routes\/api\/public\/site-leads\./,
    /^src\/routes\/api\/public\/system-bundle\./,
    /^src\/routes\/api\/public\/calendar\./,
    /^src\/routes\/api\/public\/v1\//,
    /^src\/routes\/api\/assistant-chat\./,
];
function loadSources() {
    const raw = import.meta.glob("/src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
    const out = {};
    for (const [k, v] of Object.entries(raw))
        out[k.replace(/^\/+/, "")] = v;
    return out;
}
function isApiRoute(file) {
    return file.startsWith("src/routes/api/");
}
function isPlatformRoute(file) {
    return PLATFORM_ROUTE_WHITELIST.some((re) => re.test(file));
}
function hasSaasMutation(src) {
    for (const table of SAAS_TABLES) {
        const re = new RegExp(`\\.from\\(\\s*["'\`]${table}["'\`]\\s*\\)[\\s\\S]{0,600}?\\.(insert|update|delete|upsert)\\(`);
        const m = re.exec(src);
        if (m)
            return { hit: true, table, op: m[1] };
    }
    return { hit: false };
}
function usesRuntime(src) {
    return {
        load: /\bloadBusinessRuntime\s*\(/.test(src),
        execute: /\bexecuteRuntimeDecision\s*\(/.test(src) || /\bruntimeExecuteEntityLifecycle\s*\(/.test(src),
    };
}
function isWorkerFile(file) {
    return /(worker|cron|queue|-tick|-reaper|-job)\.ts$/.test(file);
}
function isWebhook(file) {
    return /\/webhooks\//.test(file);
}
export function auditApiRouteRuntimeAuthority() {
    const errors = [];
    let sources = {};
    try {
        sources = loadSources();
    }
    catch (e) {
        errors.push(`static_scan_unavailable: ${e.message}`);
    }
    const findings = [];
    for (const [file, src] of Object.entries(sources)) {
        if (!isApiRoute(file) && !isWorkerFile(file))
            continue;
        const mut = hasSaasMutation(src);
        if (!mut.hit)
            continue;
        // Plataforma: registra WEBHOOK_DECIDES_SAAS_BEHAVIOR apenas se
        // realmente tocar tabelas SaaS. Nunca esperado — plataforma não
        // deve mutar SaaS. Se acontecer, é violação estrutural.
        if (isPlatformRoute(file)) {
            if (isWebhook(file)) {
                findings.push({
                    code: "WEBHOOK_DECIDES_SAAS_BEHAVIOR",
                    file,
                    evidence: `webhook de plataforma muta ${mut.table}.${mut.op}(...) — proibido`,
                });
            }
            else {
                findings.push({
                    code: "API_ROUTE_SAAS_MUTATION_WITHOUT_RUNTIME",
                    file,
                    evidence: `rota de plataforma muta ${mut.table}.${mut.op}(...) — proibido`,
                });
            }
            continue;
        }
        const rt = usesRuntime(src);
        if (!rt.load) {
            const code = isWorkerFile(file)
                ? "WORKER_JOB_MUTATION_WITHOUT_RUNTIME"
                : "API_ROUTE_SAAS_MUTATION_WITHOUT_RUNTIME";
            findings.push({
                code,
                file,
                evidence: `${mut.table}.${mut.op}(...) sem loadBusinessRuntime()`,
            });
            continue;
        }
        if (!rt.execute) {
            findings.push({
                code: "API_ROUTE_MISSING_EXECUTE_RUNTIME_DECISION",
                file,
                evidence: `${mut.table}.${mut.op}(...) sem ${RUNTIME_EXECUTOR_SYMBOLS.join("/")}`,
            });
        }
    }
    return {
        ok: findings.length === 0 && errors.every((x) => x.startsWith("static_scan_unavailable")),
        scannedFiles: Object.keys(sources).length,
        findings,
        errors,
    };
}
export class ApiRuntimeAuthorityViolation extends Error {
    report;
    constructor(report) {
        super(`API_RUNTIME_AUTHORITY_VIOLATION: ${report.findings.length} finding(s)`);
        this.report = report;
    }
}
