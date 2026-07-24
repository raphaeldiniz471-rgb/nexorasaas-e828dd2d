/**
 * NEXORA — BUSINESS RUNTIME CONSUMER AUDIT (Bloco B4).
 *
 * Auditoria estrutural bloqueante: prova que TODO consumidor do SaaS
 * (server functions, controllers, workers, APIs, services, hooks) que
 * toca tabelas do SaaS gerado — `saas_records`, `saas_entity_defs`,
 * `saas_events`, `saas_kpi_snapshots` — passa obrigatoriamente pelo
 * Business Runtime via `loadBusinessRuntime(...)`.
 *
 * Nenhum consumidor pode:
 *  - alterar entidades sem Runtime
 *  - executar regras/automações fora do Runtime
 *  - emitir eventos fora do Runtime
 *  - decidir estado/permissão fora do Runtime
 *  - importar `createBusinessRuntime` diretamente
 *
 * Findings sempre bloqueantes. Whitelist curta e explícita para as
 * peças que compõem o próprio Runtime (adapter, factory, projeções,
 * gate) ou que apenas mencionam as tabelas em comentários/strings.
 */

export type ConsumerFindingCode =
  | "CONSUMER_WITHOUT_RUNTIME"
  | "SERVER_FUNCTION_WITHOUT_RUNTIME"
  | "DIRECT_DATABASE_BEHAVIOR"
  | "DIRECT_RULE_EXECUTION"
  | "DIRECT_RUNTIME_IMPORT"
  | "DIRECT_ADAPTER_INVOCATION";

export type ConsumerFinding = {
  code: ConsumerFindingCode;
  file: string;
  evidence: string;
};

export type ConsumerAudit = {
  ok: boolean;
  scannedFiles: number;
  consumers: Array<{
    file: string;
    kind: "server_function" | "adapter" | "factory" | "projection" | "component" | "other";
    usesFactory: boolean;
    usesAdapter: boolean;
    touchesSaasTables: boolean;
  }>;
  findings: ConsumerFinding[];
  errors: string[];
};

// Peças do próprio Runtime — podem tocar tabelas sem carregar Factory.
const RUNTIME_INTERNALS = new Set<string>([
  "src/lib/business-runtime-engine.server.ts",
  "src/lib/business-runtime-factory.server.ts",
  "src/lib/business-runtime-factory-gate.server.ts",
  "src/lib/business-runtime-authority-gate.server.ts",
  "src/lib/business-runtime-consumer-audit.server.ts",
  "src/lib/business-rule-execution-engine.server.ts",
  "src/lib/executable-rule-projections.server.ts",
  "src/lib/business-logic/engine.ts",
  "src/lib/business-logic/event-engine.ts", // adapter puro
  "src/integrations/supabase/types.ts",
]);

// Consumidores CRUD legítimos: DEVEM importar `loadBusinessRuntime`.
const REQUIRED_FACTORY_CONSUMERS = new Set<string>([
  "src/lib/business-logic.functions.ts",
]);

// Menções de tabelas apenas em comentários/documentação (sem query).
const DOC_ONLY_MENTIONS = new Set<string>([
  "src/lib/brain-knowledge-seeder.server.ts",
]);

const SAAS_TABLES = /["'](saas_records|saas_entity_defs|saas_events|saas_kpi_snapshots)["']/;
const QUERY_CALL = /\bfrom\s*\(\s*["'](saas_records|saas_entity_defs|saas_events|saas_kpi_snapshots)["']\s*\)/;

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

function classify(file: string, src: string): "server_function" | "adapter" | "factory" | "projection" | "component" | "other" {
  if (file === "src/lib/business-logic/event-engine.ts") return "adapter";
  if (file === "src/lib/business-runtime-factory.server.ts") return "factory";
  if (file === "src/lib/executable-rule-projections.server.ts") return "projection";
  if (/\bcreateServerFn\s*\(/.test(src) || file.endsWith(".functions.ts")) return "server_function";
  if (file.endsWith(".tsx")) return "component";
  return "other";
}

function scanFile(file: string, src: string): { findings: ConsumerFinding[]; touches: boolean; usesFactory: boolean; usesAdapter: boolean } {
  const findings: ConsumerFinding[] = [];
  const push = (code: ConsumerFindingCode, evidence: string) =>
    findings.push({ code, file, evidence: evidence.slice(0, 220) });

  const usesFactory = /\bloadBusinessRuntime\s*\(/.test(src);
  const usesAdapter = /\bruntimeExecuteEntityLifecycle\s*\(/.test(src);
  const touches = QUERY_CALL.test(src);
  const mentions = SAAS_TABLES.test(src);

  // Consumidor obrigatório sem factory
  if (REQUIRED_FACTORY_CONSUMERS.has(file) && !usesFactory) {
    push("CONSUMER_WITHOUT_RUNTIME", "consumidor CRUD sem loadBusinessRuntime()");
  }

  // Qualquer arquivo (fora Runtime internals e menções de doc) que faça
  // query em tabela SaaS DEVE carregar o Runtime.
  if (!RUNTIME_INTERNALS.has(file) && !DOC_ONLY_MENTIONS.has(file)) {
    if (touches && !usesFactory) {
      const isServerFn = /\bcreateServerFn\s*\(/.test(src);
      push(
        isServerFn ? "SERVER_FUNCTION_WITHOUT_RUNTIME" : "DIRECT_DATABASE_BEHAVIOR",
        `query direta em tabela SaaS sem loadBusinessRuntime()`,
      );
    } else if (mentions && !touches && /\.(insert|update|delete|upsert)\s*\(/.test(src) && !usesFactory) {
      // fallback: menção + mutação, sem query pattern canônico
      push("DIRECT_DATABASE_BEHAVIOR", "mutação em tabela SaaS sem Runtime");
    }
  }

  // Nenhum arquivo (fora Runtime internals) pode importar
  // `createBusinessRuntime` diretamente — só a Factory constrói.
  if (!RUNTIME_INTERNALS.has(file) && /\bimport[^;]*\bcreateBusinessRuntime\b/.test(src)) {
    push("DIRECT_RUNTIME_IMPORT", "import direto de createBusinessRuntime fora da Factory");
  }

  // Adapter só pode ser invocado pelos hosts autorizados.
  if (usesAdapter && !RUNTIME_INTERNALS.has(file) && file !== "src/lib/business-logic.functions.ts") {
    push("DIRECT_ADAPTER_INVOCATION", "runtimeExecuteEntityLifecycle invocado fora do host");
  }

  // Execução direta de regras: consumidor chama `executableRules` como se
  // fosse array de execução manual (fora do Runtime).
  if (!RUNTIME_INTERNALS.has(file) && /\bexecutableRules\.(rules|forEach|map|filter)\b/.test(src)) {
    if (!usesFactory) push("DIRECT_RULE_EXECUTION", "iteração manual sobre executableRules sem Runtime");
  }

  return { findings, touches: touches || mentions, usesFactory, usesAdapter };
}

export function auditBusinessRuntimeConsumers(): ConsumerAudit {
  const errors: string[] = [];
  let sources: Record<string, string> = {};
  try {
    sources = loadSources();
  } catch (e) {
    errors.push(`glob_failed: ${(e as Error).message}`);
  }
  const findings: ConsumerFinding[] = [];
  const consumers: ConsumerAudit["consumers"] = [];
  const files = Object.keys(sources);
  for (const f of files) {
    if (!/\.(ts|tsx)$/.test(f)) continue;
    if (f.includes("routeTree.gen") || f.includes("integrations/supabase/types")) continue;
    if (f.includes("/__tests__/") || f.endsWith(".test.ts") || f.endsWith(".test.tsx")) continue;
    if (f === "src/lib/business-runtime-consumer-audit.server.ts") continue;
    const r = scanFile(f, sources[f]);
    findings.push(...r.findings);
    if (r.touches || r.usesFactory || r.usesAdapter) {
      consumers.push({
        file: f,
        kind: classify(f, sources[f]),
        usesFactory: r.usesFactory,
        usesAdapter: r.usesAdapter,
        touchesSaasTables: r.touches,
      });
    }
  }
  return { ok: findings.length === 0 && errors.length === 0, scannedFiles: files.length, consumers, findings, errors };
}

export class BusinessRuntimeConsumerViolation extends Error {
  constructor(public report: ConsumerAudit) {
    super(`BUSINESS_RUNTIME_CONSUMER_VIOLATION: ${report.findings.length} finding(s)`);
  }
}

export function assertBusinessRuntimeConsumers(): ConsumerAudit {
  const report = auditBusinessRuntimeConsumers();
  if (!report.ok) throw new BusinessRuntimeConsumerViolation(report);
  return report;
}
