/**
 * NEXORA — BUSINESS RUNTIME TRACE GATE (Bloco B5).
 *
 * Audita estruturalmente que toda execução do Business Runtime produz
 * trilha completa e auditável, materializada pelo Adapter em `saas_events`.
 *
 * Checagens (todas bloqueantes):
 *  - ADAPTER_TRACE_INCOMPLETE: o adapter (event-engine.ts) deve persistir
 *    runtimeId, trace, stateChanges, sideEffects, emittedEvents e
 *    automationRuns no payload `__runtime` de `saas_events`.
 *  - RUNTIME_DECISION_TRACE_MISSING: `RuntimeDecision` deve declarar
 *    runtimeId, timestamp, trace, emittedEvents, automationRuns,
 *    sideEffects e stateChanges.
 *  - RUNTIME_TRACE_TYPE_INCOMPLETE: `RuntimeTrace` deve conter os campos
 *    executionId, runtimeId, ruleId, sourceModule, sourceFeature,
 *    justification, projectionSignature, timestamp e decision.
 *  - SAAS_EVENTS_INSERT_WITHOUT_TRACE: qualquer `saas_events` insert
 *    fora do adapter/whitelist deve incluir bloco `__runtime`.
 *  - HARDCODED_EMPTY_TRACE: literal `trace: []` fora dos módulos base
 *    (engine/adapter/gate/tests).
 */

export type TraceFindingCode =
  | "ADAPTER_TRACE_INCOMPLETE"
  | "RUNTIME_DECISION_TRACE_MISSING"
  | "RUNTIME_TRACE_TYPE_INCOMPLETE"
  | "SAAS_EVENTS_INSERT_WITHOUT_TRACE"
  | "HARDCODED_EMPTY_TRACE";

export type TraceFinding = {
  code: TraceFindingCode;
  file: string;
  evidence: string;
};

export type TraceAudit = {
  ok: boolean;
  scannedFiles: number;
  findings: TraceFinding[];
  errors: string[];
};

const ADAPTER_FILE = "src/lib/business-logic/event-engine.ts";
const ENGINE_FILE = "src/lib/business-runtime-engine.server.ts";

// Módulos que podem manipular literais `trace: []` (base do runtime).
const EMPTY_TRACE_WHITELIST = new Set<string>([
  ENGINE_FILE,
  ADAPTER_FILE,
  "src/lib/business-runtime-trace-gate.server.ts",
  "src/lib/business-runtime-authority-gate.server.ts",
  "src/lib/business-runtime-consumer-audit.server.ts",
  "src/lib/business-rule-execution-engine.server.ts",
  "src/lib/executable-rule-projections.server.ts",
]);

// Arquivos autorizados a inserir em `saas_events` (adapter + testes).
const SAAS_EVENTS_INSERT_WHITELIST = new Set<string>([
  ADAPTER_FILE,
  "src/lib/business-runtime-trace-gate.server.ts",
]);

const REQUIRED_ADAPTER_KEYS = [
  "runtimeId",
  "trace",
  "stateChanges",
  "sideEffects",
  "emittedEvents",
  "automationRuns",
];

const REQUIRED_DECISION_KEYS = [
  "runtimeId",
  "timestamp",
  "trace",
  "emittedEvents",
  "automationRuns",
  "sideEffects",
  "stateChanges",
];

const REQUIRED_TRACE_KEYS = [
  "executionId",
  "runtimeId",
  "ruleId",
  "sourceModule",
  "sourceFeature",
  "justification",
  "projectionSignature",
  "timestamp",
  "decision",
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

function auditAdapter(src: string): TraceFinding[] {
  const out: TraceFinding[] = [];
  // Localiza o bloco `saas_events` insert dentro do adapter.
  const m = src.match(/from\(["']saas_events["']\)\s*\.insert\(([\s\S]*?)\}\s*as never\)/);
  if (!m) {
    out.push({
      code: "ADAPTER_TRACE_INCOMPLETE",
      file: ADAPTER_FILE,
      evidence: "insert em saas_events não encontrado no adapter",
    });
    return out;
  }
  const block = m[1];
  const missing = REQUIRED_ADAPTER_KEYS.filter((k) => !new RegExp(`\\b${k}\\s*:`).test(block));
  if (missing.length) {
    out.push({
      code: "ADAPTER_TRACE_INCOMPLETE",
      file: ADAPTER_FILE,
      evidence: `payload __runtime falta: ${missing.join(", ")}`,
    });
  }
  return out;
}

function auditEngine(src: string): TraceFinding[] {
  const out: TraceFinding[] = [];
  // RuntimeDecision — declaração de tipo.
  const decl = src.match(/RuntimeDecision\s*=\s*\{([\s\S]*?)\n\};/);
  if (!decl) {
    out.push({
      code: "RUNTIME_DECISION_TRACE_MISSING",
      file: ENGINE_FILE,
      evidence: "tipo RuntimeDecision não encontrado",
    });
  } else {
    const body = decl[1];
    const miss = REQUIRED_DECISION_KEYS.filter((k) => !new RegExp(`\\b${k}\\s*:`).test(body));
    if (miss.length) {
      out.push({
        code: "RUNTIME_DECISION_TRACE_MISSING",
        file: ENGINE_FILE,
        evidence: `RuntimeDecision sem: ${miss.join(", ")}`,
      });
    }
  }
  const traceDecl = src.match(/RuntimeTrace\s*=\s*\{([\s\S]*?)\n\};/);
  if (!traceDecl) {
    out.push({
      code: "RUNTIME_TRACE_TYPE_INCOMPLETE",
      file: ENGINE_FILE,
      evidence: "tipo RuntimeTrace não encontrado",
    });
  } else {
    const miss = REQUIRED_TRACE_KEYS.filter((k) => !new RegExp(`\\b${k}\\s*:`).test(traceDecl[1]));
    if (miss.length) {
      out.push({
        code: "RUNTIME_TRACE_TYPE_INCOMPLETE",
        file: ENGINE_FILE,
        evidence: `RuntimeTrace sem: ${miss.join(", ")}`,
      });
    }
  }
  return out;
}

function scanFile(file: string, src: string): TraceFinding[] {
  const out: TraceFinding[] = [];

  // 1) Inserts em saas_events fora do adapter devem incluir __runtime.
  if (!SAAS_EVENTS_INSERT_WHITELIST.has(file)) {
    const re = /from\(["']saas_events["']\)\s*\.insert\(([\s\S]*?)\)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) {
      if (!/__runtime/.test(m[1])) {
        out.push({
          code: "SAAS_EVENTS_INSERT_WITHOUT_TRACE",
          file,
          evidence: "insert em saas_events sem payload __runtime",
        });
        break;
      }
    }
  }

  // 2) trace: [] hardcoded fora dos módulos base.
  if (!EMPTY_TRACE_WHITELIST.has(file)) {
    if (/\btrace\s*:\s*\[\s*\]/.test(src)) {
      out.push({
        code: "HARDCODED_EMPTY_TRACE",
        file,
        evidence: "literal `trace: []` fora dos módulos base do Runtime",
      });
    }
  }

  return out;
}

export function auditBusinessRuntimeTrace(): TraceAudit {
  const errors: string[] = [];
  let sources: Record<string, string> = {};
  try {
    sources = loadSources();
  } catch (e) {
    errors.push(`static_scan_unavailable: ${(e as Error).message}`);
  }
  const findings: TraceFinding[] = [];
  const files = Object.keys(sources);

  if (sources[ADAPTER_FILE]) findings.push(...auditAdapter(sources[ADAPTER_FILE]));
  else if (Object.keys(sources).length > 0) errors.push(`adapter_missing:${ADAPTER_FILE}`);

  if (sources[ENGINE_FILE]) findings.push(...auditEngine(sources[ENGINE_FILE]));
  else if (Object.keys(sources).length > 0) errors.push(`engine_missing:${ENGINE_FILE}`);

  for (const f of files) {
    if (!/\.(ts|tsx)$/.test(f)) continue;
    if (f.includes("routeTree.gen") || f.includes("integrations/supabase/types")) continue;
    if (f.includes("/__tests__/") || f.endsWith(".test.ts") || f.endsWith(".test.tsx")) continue;
    findings.push(...scanFile(f, sources[f]));
  }

  return {
    ok: findings.length === 0 && errors.every((x) => x.startsWith("static_scan_unavailable")),
    scannedFiles: files.length,
    findings,
    errors,
  };
}

export class BusinessRuntimeTraceViolation extends Error {
  constructor(public report: TraceAudit) {
    super(`BUSINESS_RUNTIME_TRACE_VIOLATION: ${report.findings.length} finding(s)`);
  }
}

export function assertBusinessRuntimeTrace(): TraceAudit {
  const report = auditBusinessRuntimeTrace();
  if (!report.ok) throw new BusinessRuntimeTraceViolation(report);
  return report;
}
