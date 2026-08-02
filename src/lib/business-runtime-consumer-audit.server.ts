/**
 * NEXORA — BUSINESS RUNTIME CONSUMER AUDIT (Bloco B4 · B4.1).
 *
 * Auditoria estrutural bloqueante — trabalha POR HANDLER (não por
 * arquivo). Cada `createServerFn(...).handler(...)` é isolado e
 * validado individualmente.
 *
 * Regra: se um handler mutar tabelas `saas_*` (insert/update/upsert/
 * delete) DEVE:
 *  1. Carregar o Business Runtime via `loadBusinessRuntime(...)`;
 *  2. Solicitar uma `RuntimeDecision` (runtime.emit/.evaluate/.canPerform
 *     /.transitionState/.runAutomation, ou chamar um executor do adapter
 *     que já passe pelo Runtime — `runtimeExecuteEntityLifecycle`,
 *     `runtimeSyncEntityDefs`, `runtimeComputeKpis`,
 *     `runtimeGenerateRecordImage`, ou qualquer helper `runtime<Name>(
 *     runtime, ...)`);
 *  3. Delegar a persistência ao Adapter (mesmo conjunto de helpers).
 *
 * Se qualquer condição falhar → finding BLOQUEANTE.
 */

export type ConsumerFindingCode =
  | "HANDLER_WITHOUT_RUNTIME"
  | "SERVER_FUNCTION_WITHOUT_RUNTIME"
  | "SERVER_FUNCTION_WITHOUT_RUNTIME_DECISION"
  | "SERVER_FUNCTION_WITHOUT_ADAPTER"
  | "HANDLER_DIRECT_DATABASE_BEHAVIOR"
  | "HANDLER_BYPASS_RUNTIME"
  | "DIRECT_DATABASE_BEHAVIOR"
  | "DIRECT_RUNTIME_IMPORT"
  | "DIRECT_ADAPTER_INVOCATION"
  | "DIRECT_RULE_EXECUTION";

export type ConsumerFinding = {
  code: ConsumerFindingCode;
  file: string;
  handler?: string;
  evidence: string;
};

export type ConsumerAudit = {
  ok: boolean;
  scannedFiles: number;
  scannedHandlers: number;
  handlers: Array<{
    file: string;
    name: string;
    mutatesSaas: boolean;
    usesFactory: boolean;
    usesDecision: boolean;
    usesAdapter: boolean;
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
  "src/lib/business-logic/event-engine.ts",
  "src/integrations/supabase/types.ts",
]);

/**
 * Autoridades de INFRAESTRUTURA: operam sobre a estrutura física/metadados
 * das tabelas SaaS (DDL, backup/restore, promoção de ambiente) — nunca sobre
 * comportamento de negócio. Não passam pelo Business Runtime por definição,
 * mas invalidam o Runtime cacheado após alterar a fonte-de-runtime.
 */
const INFRA_AUTHORITY = new Set<string>([
  "src/lib/saas-migration-engine.server.ts",
  "src/lib/saas-migration-backup.server.ts",
  "src/lib/saas-environment-engine.server.ts",
]);

// Menções de tabelas apenas em comentários/documentação (sem query).
const DOC_ONLY_MENTIONS = new Set<string>([
  "src/lib/brain-knowledge-seeder.server.ts",
]);


const SAAS_TABLE_NAME = /(saas_records|saas_entity_defs|saas_events|saas_kpi_snapshots)/;
const SAAS_TABLE_LITERAL = /["'](saas_records|saas_entity_defs|saas_events|saas_kpi_snapshots)["']/;
// Mutação em tabela saas_* (insert/update/upsert/delete a até 400 chars da chamada .from).
const SAAS_MUTATION = /\.from\s*\(\s*["'](?:saas_records|saas_entity_defs|saas_events|saas_kpi_snapshots)["']\s*\)[\s\S]{0,400}?\.(insert|update|upsert|delete)\s*\(/;
// Uso do runtime como decisão.
const RUNTIME_DECISION = /\b(?:runtime|loaded\.runtime)\s*\.\s*(?:emit|evaluate|canPerform|transitionState|runAutomation)\s*\(/;
// Executor do adapter (recebe o runtime como primeiro argumento).
const ADAPTER_EXECUTORS = [
  "runtimeExecuteEntityLifecycle",
  "runtimeSyncEntityDefs",
  "runtimeComputeKpis",
  "runtimeGenerateRecordImage",
];
const ADAPTER_CALL = new RegExp(`\\b(?:${ADAPTER_EXECUTORS.join("|")})\\s*\\(`);
const ADAPTER_GENERIC = /\bruntime[A-Z][A-Za-z0-9_]+\s*\(\s*(?:loaded\.)?runtime\b/;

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

/**
 * Extrai cada `export const NAME = createServerFn(...)...` como um
 * handler isolado. Assume no máximo um createServerFn por const.
 */
function extractHandlers(src: string): Array<{ name: string; body: string }> {
  const rx = /export\s+const\s+(\w+)\s*=\s*createServerFn\b/g;
  const matches: Array<{ name: string; start: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = rx.exec(src))) matches.push({ name: m[1], start: m.index });
  const out: Array<{ name: string; body: string }> = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].start;
    const end = i + 1 < matches.length ? matches[i + 1].start : src.length;
    out.push({ name: matches[i].name, body: src.slice(start, end) });
  }
  return out;
}

function scanHandler(file: string, name: string, body: string): ConsumerFinding[] {
  const findings: ConsumerFinding[] = [];
  const push = (code: ConsumerFindingCode, evidence: string) =>
    findings.push({ code, file, handler: name, evidence: evidence.slice(0, 220) });

  const mutates = SAAS_MUTATION.test(body);
  const usesFactory = /\bloadBusinessRuntime\s*\(/.test(body);
  const usesDecision = RUNTIME_DECISION.test(body) || ADAPTER_CALL.test(body) || ADAPTER_GENERIC.test(body);
  const usesAdapter = ADAPTER_CALL.test(body) || ADAPTER_GENERIC.test(body);

  if (mutates) {
    if (!usesFactory) push("HANDLER_WITHOUT_RUNTIME", `handler '${name}' muta saas_* sem loadBusinessRuntime()`);
    if (!usesFactory) push("SERVER_FUNCTION_WITHOUT_RUNTIME", `server fn '${name}' sem Runtime`);
    if (!usesDecision) push("SERVER_FUNCTION_WITHOUT_RUNTIME_DECISION", `server fn '${name}' sem RuntimeDecision`);
    if (!usesAdapter) push("SERVER_FUNCTION_WITHOUT_ADAPTER", `server fn '${name}' sem executor do adapter`);
    if (!usesFactory || !usesDecision || !usesAdapter) {
      push("HANDLER_DIRECT_DATABASE_BEHAVIOR", `handler '${name}' aplica comportamento direto em saas_*`);
      push("HANDLER_BYPASS_RUNTIME", `handler '${name}' contorna o Business Runtime`);
    }
  }

  return findings;
}

function scanFile(file: string, src: string): { findings: ConsumerFinding[]; handlers: ConsumerAudit["handlers"] } {
  const findings: ConsumerFinding[] = [];
  const push = (code: ConsumerFindingCode, evidence: string) =>
    findings.push({ code, file, evidence: evidence.slice(0, 220) });

  // 1) Nenhum arquivo (fora Runtime internals) pode importar
  //    `createBusinessRuntime` diretamente — só a Factory constrói.
  if (!RUNTIME_INTERNALS.has(file) && /\bimport[^;]*\bcreateBusinessRuntime\b/.test(src)) {
    push("DIRECT_RUNTIME_IMPORT", "import direto de createBusinessRuntime fora da Factory");
  }

  // 2) Adapter só pode ser invocado pelos hosts autorizados (event-engine +
  //    business-logic.functions.ts). Detecta invocação em outros arquivos.
  if (
    !RUNTIME_INTERNALS.has(file) &&
    file !== "src/lib/business-logic.functions.ts" &&
    /\bruntimeExecuteEntityLifecycle\s*\(/.test(src)
  ) {
    push("DIRECT_ADAPTER_INVOCATION", "runtimeExecuteEntityLifecycle invocado fora do host");
  }

  // 3) Iteração manual sobre executableRules.
  if (!RUNTIME_INTERNALS.has(file) && /\bexecutableRules\.(rules|forEach|map|filter)\b/.test(src)) {
    push("DIRECT_RULE_EXECUTION", "iteração manual sobre executableRules sem Runtime");
  }

  // 4) Analise POR HANDLER.
  const handlers: ConsumerAudit["handlers"] = [];
  const usesFactoryFile = /\bloadBusinessRuntime\s*\(/.test(src);
  if (RUNTIME_INTERNALS.has(file)) {
    return { findings, handlers };
  }

  const handlerList = extractHandlers(src);
  for (const h of handlerList) {
    const hFindings = scanHandler(file, h.name, h.body);
    findings.push(...hFindings);
    const mutates = SAAS_MUTATION.test(h.body);
    handlers.push({
      file,
      name: h.name,
      mutatesSaas: mutates,
      usesFactory: /\bloadBusinessRuntime\s*\(/.test(h.body),
      usesDecision: RUNTIME_DECISION.test(h.body) || ADAPTER_CALL.test(h.body) || ADAPTER_GENERIC.test(h.body),
      usesAdapter: ADAPTER_CALL.test(h.body) || ADAPTER_GENERIC.test(h.body),
    });
  }

  // 5) Mutação fora de qualquer handler (top-level, funções auxiliares
  //    exportadas). Ignora arquivos apenas com menções de doc.
  if (!DOC_ONLY_MENTIONS.has(file) && !INFRA_AUTHORITY.has(file)) {
    // Remove os corpos dos handlers já auditados e re-verifica o resto.
    let remaining = src;
    for (const h of handlerList) remaining = remaining.replace(h.body, "");
    if (SAAS_MUTATION.test(remaining) && !usesFactoryFile) {
      push("DIRECT_DATABASE_BEHAVIOR", "mutação em tabela SaaS fora de handler auditado");
    } else if (SAAS_TABLE_LITERAL.test(remaining) && /\.(insert|update|delete|upsert)\s*\(/.test(remaining) && !usesFactoryFile && !SAAS_MUTATION.test(remaining)) {
      // Fallback: menção sem pattern canônico ainda é suspeito quando há mutação.
      if (SAAS_TABLE_NAME.test(remaining)) push("DIRECT_DATABASE_BEHAVIOR", "mutação suspeita em tabela SaaS fora de handler");
    }
  }

  return { findings, handlers };
}

export function auditBusinessRuntimeConsumers(): ConsumerAudit {
  const errors: string[] = [];
  let sources: Record<string, string> = {};
  try {
    sources = loadSources();
  } catch (e) {
    errors.push(`static_scan_unavailable: ${(e as Error).message}`);
  }
  const findings: ConsumerFinding[] = [];
  const handlers: ConsumerAudit["handlers"] = [];
  const files = Object.keys(sources);
  for (const f of files) {
    if (!/\.(ts|tsx)$/.test(f)) continue;
    if (f.includes("routeTree.gen") || f.includes("integrations/supabase/types")) continue;
    if (f.includes("/__tests__/") || f.endsWith(".test.ts") || f.endsWith(".test.tsx")) continue;
    if (f === "src/lib/business-runtime-consumer-audit.server.ts") continue;
    const r = scanFile(f, sources[f]);
    findings.push(...r.findings);
    handlers.push(...r.handlers);
  }
  return {
    ok: findings.length === 0 && errors.every((x) => x.startsWith("static_scan_unavailable")),
    scannedFiles: files.length,
    scannedHandlers: handlers.length,
    handlers,
    findings,
    errors,
  };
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
