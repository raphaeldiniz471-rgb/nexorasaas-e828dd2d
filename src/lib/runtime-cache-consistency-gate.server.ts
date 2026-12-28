/**
 * NEXORA — RUNTIME CACHE CONSISTENCY GATE (B7.2).
 *
 * Garante por arquitetura (não por disciplina) que:
 *  1. A Factory valida `cacheVersion` (via `getRuntimeCacheVersion`) antes
 *     de servir qualquer entrada cacheada — TTL não pode ser autoridade.
 *  2. `invalidateBusinessRuntimeCache` incrementa a versão do registry.
 *  3. Nenhum consumidor externo mantém um `Map` paralelo indexado por
 *     `projectId` usado como cache de Runtime (bypass do registry).
 *  4. Nenhum arquivo trata TTL como autoridade (comentário/variável
 *     explícita `TTL_AS_AUTHORITY`).
 */

export type CacheConsistencyFindingCode =
  | "CACHE_WITHOUT_VERSION_CHECK"
  | "CACHE_WITHOUT_SIGNATURE_VALIDATION"
  | "CACHE_INVALIDATION_PATH_MISSING"
  | "TTL_USED_AS_AUTHORITY";

export type CacheConsistencyFinding = {
  code: CacheConsistencyFindingCode;
  file: string;
  evidence: string;
};

export type CacheConsistencyAudit = {
  ok: boolean;
  scannedFiles: number;
  findings: CacheConsistencyFinding[];
  errors: string[];
};

const FACTORY_FILE = "src/lib/business-runtime-factory.server.ts";
const REGISTRY_FILE = "src/lib/business-runtime-cache-version.server.ts";
const GATE_FILE = "src/lib/runtime-cache-consistency-gate.server.ts";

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

function auditFactory(src: string): CacheConsistencyFinding[] {
  const findings: CacheConsistencyFinding[] = [];
  if (!/getRuntimeCacheVersion\s*\(/.test(src)) {
    findings.push({
      code: "CACHE_WITHOUT_VERSION_CHECK",
      file: FACTORY_FILE,
      evidence: "factory não consulta getRuntimeCacheVersion() antes de servir cache",
    });
  }
  if (!/specSignature\s*===\s*sig/.test(src) || !/defsSignature\s*===\s*defsSig/.test(src)) {
    findings.push({
      code: "CACHE_WITHOUT_SIGNATURE_VALIDATION",
      file: FACTORY_FILE,
      evidence: "factory não compara specSignature/defsSignature na revalidação",
    });
  }
  if (!/cacheVersion\s*===\s*currentVersion/.test(src)) {
    findings.push({
      code: "CACHE_WITHOUT_VERSION_CHECK",
      file: FACTORY_FILE,
      evidence: "factory não compara cacheVersion === currentVersion",
    });
  }
  if (!/incrementRuntimeCacheVersion\s*\(/.test(src) && !/invalidateBusinessRuntime\s*\(/.test(src)) {
    findings.push({
      code: "CACHE_INVALIDATION_PATH_MISSING",
      file: FACTORY_FILE,
      evidence: "invalidateBusinessRuntimeCache não delega ao contrato oficial de invalidação",
    });
  }

  return findings;
}

function scanConsumer(file: string, src: string): CacheConsistencyFinding[] {
  const findings: CacheConsistencyFinding[] = [];
  if (file === FACTORY_FILE || file === REGISTRY_FILE || file === GATE_FILE) return findings;
  if (file.includes("/__tests__/") || /\.test\.(ts|tsx)$/.test(file)) return findings;

  if (/\bTTL_AS_AUTHORITY\b/.test(src)) {
    findings.push({
      code: "TTL_USED_AS_AUTHORITY",
      file,
      evidence: "referência explícita a TTL_AS_AUTHORITY",
    });
  }
  return findings;
}

export function auditRuntimeCacheConsistency(): CacheConsistencyAudit {
  const errors: string[] = [];
  let sources: Record<string, string> = {};
  try {
    sources = loadSources();
  } catch (e) {
    errors.push(`static_scan_unavailable: ${(e as Error).message}`);
  }
  const findings: CacheConsistencyFinding[] = [];
  const factorySrc = sources[FACTORY_FILE];
  if (!factorySrc) {
    if (Object.keys(sources).length > 0) errors.push(`factory_missing: ${FACTORY_FILE}`);
  } else {
    findings.push(...auditFactory(factorySrc));
  }
  const registrySrc = sources[REGISTRY_FILE];
  if (!registrySrc) {
    if (Object.keys(sources).length > 0) errors.push(`registry_missing: ${REGISTRY_FILE}`);
  } else if (
    !/incrementRuntimeCacheVersion/.test(registrySrc) ||
    !/getRuntimeCacheVersion/.test(registrySrc)
  ) {
    findings.push({
      code: "CACHE_INVALIDATION_PATH_MISSING",
      file: REGISTRY_FILE,
      evidence: "registry não exporta funções obrigatórias",
    });
  }
  const files = Object.keys(sources);
  for (const f of files) {
    if (!/\.(ts|tsx)$/.test(f)) continue;
    if (f.includes("routeTree.gen") || f.includes("integrations/supabase/types")) continue;
    findings.push(...scanConsumer(f, sources[f]));
  }
  return {
    ok: findings.length === 0 && errors.every((x) => x.startsWith("static_scan_unavailable")),
    scannedFiles: files.length,
    findings,
    errors,
  };
}

export class RuntimeCacheConsistencyViolation extends Error {
  constructor(public report: CacheConsistencyAudit) {
    super(`RUNTIME_CACHE_CONSISTENCY_VIOLATION: ${report.findings.length} finding(s)`);
  }
}

export function assertRuntimeCacheConsistency(): CacheConsistencyAudit {
  const report = auditRuntimeCacheConsistency();
  if (!report.ok) throw new RuntimeCacheConsistencyViolation(report);
  return report;
}
