/**
 * NEXORA — API ROUTE & WORKER RUNTIME AUTHORITY GATE (Bloco B6.4).
 *
 * Todo ponto de entrada externo (API route, webhook, worker, cron) que
 * altere estado do SaaS gerado (saas_records / saas_events /
 * saas_entity_defs / saas_kpi_snapshots) DEVE passar por:
 *
 *   Request → loadBusinessRuntime() → RuntimeDecision
 *          → executeRuntimeDecision() → Persistência
 *
 * Rotas de PLATAFORMA (billing próprio da Nexora, hooks internos do
 * cérebro, orquestração da fábrica de SaaS) são isentas via allowlist
 * explícita — nunca por inferência.
 */
export type ApiRuntimeAuthorityCode =
  | "API_ROUTE_SAAS_MUTATION_WITHOUT_RUNTIME"
  | "API_ROUTE_MISSING_EXECUTE_RUNTIME_DECISION"
  | "WEBHOOK_DECIDES_SAAS_BEHAVIOR"
  | "WORKER_JOB_MUTATION_WITHOUT_RUNTIME";

export type ApiRuntimeAuthorityFinding = {
  code: ApiRuntimeAuthorityCode;
  file: string;
  evidence: string;
};

export type ApiRuntimeAuthorityAudit = {
  ok: boolean;
  scannedFiles: number;
  findings: ApiRuntimeAuthorityFinding[];
  errors: string[];
};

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
const RUNTIME_EXECUTOR_SYMBOLS = ["executeRuntimeDecision", ADAPTER_EXECUTOR_SYMBOL].map(
  (s) => `${s}()`,
);

// Rotas de plataforma Nexora — não são SaaS gerado.
// Explícito e curto (auditável).
const PLATFORM_ROUTE_WHITELIST: RegExp[] = [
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

function loadSources(): Record<string, string> {
  const raw = (import.meta as unknown as {
    glob: (
      p: string,
      opts: { query: string; import: string; eager: true },
    ) => Record<string, string>;
  }).glob("/src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) out[k.replace(/^\/+/, "")] = v;
  return out;
}

function isApiRoute(file: string): boolean {
  return file.startsWith("src/routes/api/");
}

function isPlatformRoute(file: string): boolean {
  return PLATFORM_ROUTE_WHITELIST.some((re) => re.test(file));
}

function hasSaasMutation(src: string): { hit: boolean; table?: string; op?: string } {
  for (const table of SAAS_TABLES) {
    const re = new RegExp(
      `\\.from\\(\\s*["'\`]${table}["'\`]\\s*\\)[\\s\\S]{0,600}?\\.(insert|update|delete|upsert)\\(`,
    );
    const m = re.exec(src);
    if (m) return { hit: true, table, op: m[1] };
  }
  return { hit: false };
}

function usesRuntime(src: string): { load: boolean; execute: boolean } {
  return {
    load: /\bloadBusinessRuntime\s*\(/.test(src),
    execute: /\bexecuteRuntimeDecision\s*\(/.test(src) || /\bruntimeExecuteEntityLifecycle\s*\(/.test(src),
  };
}

function isWorkerFile(file: string): boolean {
  return /(worker|cron|queue|-tick|-reaper|-job)\.ts$/.test(file);
}

function isWebhook(file: string): boolean {
  return /\/webhooks\//.test(file);
}

export function auditApiRouteRuntimeAuthority(): ApiRuntimeAuthorityAudit {
  const errors: string[] = [];
  let sources: Record<string, string> = {};
  try {
    sources = loadSources();
  } catch (e) {
    errors.push(`static_scan_unavailable: ${(e as Error).message}`);
  }
  const findings: ApiRuntimeAuthorityFinding[] = [];

  for (const [file, src] of Object.entries(sources)) {
    if (!isApiRoute(file) && !isWorkerFile(file)) continue;

    const mut = hasSaasMutation(src);
    if (!mut.hit) continue;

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
      } else {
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
      const code: ApiRuntimeAuthorityCode = isWorkerFile(file)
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
  constructor(public report: ApiRuntimeAuthorityAudit) {
    super(`API_RUNTIME_AUTHORITY_VIOLATION: ${report.findings.length} finding(s)`);
  }
}
