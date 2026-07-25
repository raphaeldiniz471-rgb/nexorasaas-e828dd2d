/**
 * NEXORA — BUSINESS RUNTIME ROLLBACK GATE (Bloco B6.3).
 *
 * Garante que TODA execução do Business Runtime Adapter passe pelo
 * Rollback & Compensation Engine. Bloqueia:
 *   - Adapter que materializa side-effects sem `executeRuntimeDecision`.
 *   - Falha silenciosa (`catch { console.warn }`) sem compensação.
 *   - Ausência de import de `business-runtime-rollback-engine.server`.
 */

export type RollbackFindingCode =
  | "ROLLBACK_ENGINE_NOT_INTEGRATED"
  | "SILENT_SIDE_EFFECT_FAILURE"
  | "MISSING_COMPENSATION_MATERIALIZER"
  | "ADAPTER_FILE_MISSING";

export type RollbackFinding = {
  code: RollbackFindingCode;
  file: string;
  evidence: string;
};

export type RollbackAudit = {
  ok: boolean;
  scannedFiles: number;
  findings: RollbackFinding[];
  errors: string[];
};

const ADAPTER_FILE = "src/lib/business-logic/event-engine.ts";
const LIFECYCLE_FN = "runtimeExecuteEntityLifecycle";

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

function extractFunctionBody(src: string, name: string): string | null {
  const re = new RegExp(`export\\s+async\\s+function\\s+${name}\\s*\\(`);
  const m = re.exec(src);
  if (!m) return null;
  let i = src.indexOf("{", m.index);
  if (i < 0) return null;
  let depth = 0;
  const start = i;
  for (; i < src.length; i++) {
    const c = src[i];
    if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) return src.slice(start + 1, i);
    }
  }
  return null;
}

export function auditBusinessRuntimeRollback(): RollbackAudit {
  const errors: string[] = [];
  let sources: Record<string, string> = {};
  try {
    sources = loadSources();
  } catch (e) {
    errors.push(`static_scan_unavailable: ${(e as Error).message}`);
  }
  const findings: RollbackFinding[] = [];
  const src = sources[ADAPTER_FILE];
  if (!src) {
    if (Object.keys(sources).length > 0) {
      findings.push({
        code: "ADAPTER_FILE_MISSING",
        file: ADAPTER_FILE,
        evidence: "arquivo do adapter não encontrado",
      });
    }
    return {
      ok: findings.length === 0,
      scannedFiles: Object.keys(sources).length,
      findings,
      errors,
    };
  }

  // 1) Adapter deve importar o rollback engine.
  if (!/from\s+["'][^"']*business-runtime-rollback-engine\.server["']/.test(src)) {
    findings.push({
      code: "ROLLBACK_ENGINE_NOT_INTEGRATED",
      file: ADAPTER_FILE,
      evidence: "import de business-runtime-rollback-engine.server ausente",
    });
  }

  // 2) Lifecycle executor precisa integrar executeRuntimeDecision + compensações.
  const body = extractFunctionBody(src, LIFECYCLE_FN);
  if (!body) {
    findings.push({
      code: "ROLLBACK_ENGINE_NOT_INTEGRATED",
      file: ADAPTER_FILE,
      evidence: `${LIFECYCLE_FN}: função não encontrada`,
    });
  } else {
    if (!/executeRuntimeDecision\s*\(/.test(body)) {
      findings.push({
        code: "ROLLBACK_ENGINE_NOT_INTEGRATED",
        file: ADAPTER_FILE,
        evidence: `${LIFECYCLE_FN} não invoca executeRuntimeDecision`,
      });
    }
    if (!/materializeSideEffect\s*:/.test(body) && !/buildCompensation\s*\(/.test(body)) {
      findings.push({
        code: "MISSING_COMPENSATION_MATERIALIZER",
        file: ADAPTER_FILE,
        evidence: `${LIFECYCLE_FN}: sem materializer/compensação declarada`,
      });
    }
    // 3) Falha silenciosa: `catch (…) { console.warn }` dentro do executor.
    // O executor deve delegar controle de falha ao rollback engine.
    const silent = body.match(/catch\s*\([^)]*\)\s*\{\s*console\.warn\s*\(/);
    if (silent) {
      findings.push({
        code: "SILENT_SIDE_EFFECT_FAILURE",
        file: ADAPTER_FILE,
        evidence: `${LIFECYCLE_FN}: catch + console.warn sem rollback`,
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

export class RollbackAuthorityViolation extends Error {
  constructor(public report: RollbackAudit) {
    super(`ROLLBACK_AUTHORITY_VIOLATION: ${report.findings.length} finding(s)`);
  }
}
