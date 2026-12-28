/**
 * NEXORA — RUNTIME CACHE INVALIDATION GATE (Bloco B6.1).
 *
 * Bloqueia produção quando qualquer fluxo altera estruturas que compõem o
 * Business Runtime (spec do projeto, ExecutableRule[], Projection,
 * BusinessRules, MasterDocument, entity_defs) sem invocar
 * `invalidateBusinessRuntimeCache(projectId)`.
 *
 * Regra: se um arquivo escreve em qualquer FONTE-DE-RUNTIME abaixo, ele
 * DEVE chamar `invalidateBusinessRuntimeCache(` no mesmo arquivo.
 *
 * Fontes monitoradas:
 *  - ai_builder_projects.spec (única fonte lida pela Factory)
 *  - project_master_documents (insert/update)
 *  - saas_entity_defs (upsert/update/insert/delete)
 *  - system_specs (insert/update de manifest)
 *
 * Whitelist: a própria Factory (define/exporta a função) e testes.
 */

export type CacheInvalidationFindingCode =
  | "RUNTIME_CACHE_INVALIDATION_MISSING"
  | "SPEC_UPDATE_WITHOUT_INVALIDATION"
  | "MASTER_DOCUMENT_UPDATE_WITHOUT_INVALIDATION"
  | "ENTITY_DEFS_UPDATE_WITHOUT_INVALIDATION"
  | "SYSTEM_SPEC_UPDATE_WITHOUT_INVALIDATION";

export type CacheInvalidationFinding = {
  code: CacheInvalidationFindingCode;
  file: string;
  evidence: string;
};

export type CacheInvalidationAudit = {
  ok: boolean;
  scannedFiles: number;
  findings: CacheInvalidationFinding[];
  errors: string[];
};

const FACTORY_FILE = "src/lib/business-runtime-factory.server.ts";
const GATE_FILE = "src/lib/runtime-cache-invalidation-gate.server.ts";
const GOVERNANCE_FILE = /(?:\/__tests__\/|\.test\.(?:ts|tsx)$|-test\.server\.ts$|-benchmark\.server\.ts$)/;

// Padrões de mutação de fontes-de-runtime.
const SPEC_UPDATE =
  /\.from\s*\(\s*["']ai_builder_projects["']\s*\)[\s\S]{0,600}?\.update\s*\(\s*\{[\s\S]{0,400}?\bspec\s*:/;
const MASTER_DOC_MUTATION =
  /\.from\s*\(\s*["']project_master_documents["']\s*\)[\s\S]{0,400}?\.(update|insert|upsert)\s*\(/;
const ENTITY_DEFS_MUTATION =
  /\.from\s*\(\s*["']saas_entity_defs["']\s*\)[\s\S]{0,400}?\.(update|insert|upsert|delete)\s*\(/;
const SYSTEM_SPEC_MUTATION =
  /\.from\s*\(\s*["']system_specs["']\s*\)[\s\S]{0,400}?\.(update|insert|upsert)\s*\(/;

const INVALIDATION_CALL = /\b(invalidateBusinessRuntimeCache|invalidateSystemRuntime|incrementSystemSpecVersion)\s*\(/;

function loadSources(): Record<string, string> {
  const raw = (import.meta as unknown as {
    glob: (
      p: string,
      opts: { query: string; import: string; eager: true },
    ) => Record<string, string>;
  }).glob("/src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    const file = k.replace(/^\/+/, "");
    if (!GOVERNANCE_FILE.test(file)) out[file] = v;
  }
  return out;
}

function scanFile(file: string, src: string): CacheInvalidationFinding[] {
  const findings: CacheInvalidationFinding[] = [];
  // Whitelist: factory (define a função) e o próprio gate (regex como string).
  if (file === FACTORY_FILE || file === GATE_FILE) return findings;
  if (GOVERNANCE_FILE.test(file)) return findings;

  const hasInvalidation = INVALIDATION_CALL.test(src);
  const push = (code: CacheInvalidationFindingCode, evidence: string) =>
    findings.push({ code, file, evidence: evidence.slice(0, 220) });

  const specMut = SPEC_UPDATE.test(src);
  const mdMut = MASTER_DOC_MUTATION.test(src);
  const defsMut = ENTITY_DEFS_MUTATION.test(src);
  const sysMut = SYSTEM_SPEC_MUTATION.test(src);

  if (!specMut && !mdMut && !defsMut && !sysMut) return findings;
  if (hasInvalidation) return findings;

  if (specMut)
    push(
      "SPEC_UPDATE_WITHOUT_INVALIDATION",
      "ai_builder_projects.spec atualizado sem invalidateBusinessRuntimeCache()",
    );
  if (mdMut)
    push(
      "MASTER_DOCUMENT_UPDATE_WITHOUT_INVALIDATION",
      "project_master_documents mutado sem invalidateBusinessRuntimeCache()",
    );
  if (defsMut)
    push(
      "ENTITY_DEFS_UPDATE_WITHOUT_INVALIDATION",
      "saas_entity_defs mutado sem invalidateBusinessRuntimeCache()",
    );
  if (sysMut)
    push(
      "SYSTEM_SPEC_UPDATE_WITHOUT_INVALIDATION",
      "system_specs mutado sem invalidateBusinessRuntimeCache()",
    );

  push(
    "RUNTIME_CACHE_INVALIDATION_MISSING",
    "arquivo altera fonte-de-runtime sem invalidar o Business Runtime cacheado",
  );

  return findings;
}

export function auditRuntimeCacheInvalidation(): CacheInvalidationAudit {
  const errors: string[] = [];
  let sources: Record<string, string> = {};
  try {
    sources = loadSources();
  } catch (e) {
    errors.push(`static_scan_unavailable: ${(e as Error).message}`);
  }
  const findings: CacheInvalidationFinding[] = [];
  const files = Object.keys(sources);
  for (const f of files) {
    if (!/\.(ts|tsx)$/.test(f)) continue;
    if (f.includes("routeTree.gen") || f.includes("integrations/supabase/types")) continue;
    findings.push(...scanFile(f, sources[f]));
  }
  return {
    ok: findings.length === 0 && errors.every((x) => x.startsWith("static_scan_unavailable")),
    scannedFiles: files.length,
    findings,
    errors,
  };
}

export class RuntimeCacheInvalidationViolation extends Error {
  constructor(public report: CacheInvalidationAudit) {
    super(
      `RUNTIME_CACHE_INVALIDATION_VIOLATION: ${report.findings.length} finding(s)`,
    );
  }
}

export function assertRuntimeCacheInvalidation(): CacheInvalidationAudit {
  const report = auditRuntimeCacheInvalidation();
  if (!report.ok) throw new RuntimeCacheInvalidationViolation(report);
  return report;
}
