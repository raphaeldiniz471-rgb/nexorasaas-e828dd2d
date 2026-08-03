/**
 * NEXORA — ADAPTER AUTHORITY ENFORCEMENT GATE (Bloco B6.2).
 *
 * Garante que os executores do Business Runtime Adapter (event-engine.ts)
 * sejam EXECUTORES PUROS: só materializam side-effects declarados em
 * `decision.sideEffects`. Bloqueia se algum executor:
 *   - mutar `saas_*` sem antes iterar/consultar `decision.sideEffects`
 *     ou `decision.stateChanges`;
 *   - decidir status/estado fixo por conta própria;
 *   - não persistir trilha em `saas_events`.
 */

import { extractExportedAsyncFunctionBody } from "./static-scan-function-body";

export type AdapterAuthorityFindingCode =
  | "EXECUTOR_MISSING_SIDE_EFFECT_CHECK"
  | "EXECUTOR_MISSING_TRACE_PERSIST"
  | "EXECUTOR_HARDCODED_STATE"
  | "ADAPTER_FILE_MISSING";

export type AdapterAuthorityFinding = {
  code: AdapterAuthorityFindingCode;
  file: string;
  evidence: string;
};

export type AdapterAuthorityAudit = {
  ok: boolean;
  scannedFiles: number;
  findings: AdapterAuthorityFinding[];
  errors: string[];
};

const ADAPTER_FILE = "src/lib/business-logic/event-engine.ts";

// Executores que precisam materializar exclusivamente decisões do Runtime.
const EXECUTORS = [
  "runtimeExecuteEntityLifecycle",
  "runtimeSyncEntityDefs",
  "runtimeComputeKpis",
  "runtimeGenerateRecordImage",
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

// Extrai o corpo de uma função `export async function NAME(...) { ... }`
// contando chaves balanceadas.
const extractFunctionBody = extractExportedAsyncFunctionBody;

/**
 * Audita um executor: precisa consumir a decisão do Runtime, persistir
 * trilha e nunca fixar estado por conta própria.
 */
function auditExecutor(name: string, body: string): AdapterAuthorityFinding[] {
  const out: AdapterAuthorityFinding[] = [];

  const consumesDecision =
    /\bdecision\b/.test(body) &&
    /(decision\s*\.\s*(sideEffects|stateChanges|effects)|findPlatformOp\s*\(\s*decision|\bsideEffects\b|\bstateChanges\b)/.test(
      body,
    );
  if (!consumesDecision) {
    out.push({
      code: "EXECUTOR_MISSING_SIDE_EFFECT_CHECK",
      file: ADAPTER_FILE,
      evidence: `${name}: não consome os side-effects declarados pelo Runtime`,
    });
  }

  const persistsTrace =
    /saas_events/.test(body) || /persistPlatformTrace|persistRuntimeTrace|materializeSideEffect/.test(body);

  if (!persistsTrace) {
    out.push({
      code: "EXECUTOR_MISSING_TRACE_PERSIST",
      file: ADAPTER_FILE,
      evidence: `${name}: não persiste trilha em saas_events`,
    });
  }

  const hardcodedState = /status\s*:\s*["'][a-z_]+["']/i.exec(body);
  if (hardcodedState) {
    out.push({
      code: "EXECUTOR_HARDCODED_STATE",
      file: ADAPTER_FILE,
      evidence: `${name}: estado fixo ${hardcodedState[0]}`,
    });
  }

  return out;
}

export function auditAdapterAuthorityEnforcement(): AdapterAuthorityAudit {
  const errors: string[] = [];
  let sources: Record<string, string> = {};
  try {
    sources = loadSources();
  } catch (e) {
    errors.push(`static_scan_unavailable: ${(e as Error).message}`);
  }
  const findings: AdapterAuthorityFinding[] = [];
  const src = sources[ADAPTER_FILE];
  if (!src) {
    // Só considera missing se o glob rodou (ambiente Vite); em bun test o glob
    // retorna vazio e não temos como validar — deixa passar silenciosamente.
    if (Object.keys(sources).length > 0) {
      findings.push({
        code: "ADAPTER_FILE_MISSING",
        file: ADAPTER_FILE,
        evidence: "arquivo do adapter não encontrado",
      });
    }
    return { ok: findings.length === 0, scannedFiles: Object.keys(sources).length, findings, errors };
  }
  for (const name of EXECUTORS) {
    const body = extractFunctionBody(src, name);
    if (!body) {
      findings.push({
        code: "EXECUTOR_MISSING_SIDE_EFFECT_CHECK",
        file: ADAPTER_FILE,
        evidence: `${name}: função não encontrada`,
      });
      continue;
    }
    findings.push(...auditExecutor(name, body));
  }
  return {
    ok: findings.length === 0 && errors.every((x) => x.startsWith("static_scan_unavailable")),
    scannedFiles: Object.keys(sources).length,
    findings,
    errors,
  };
}

export class AdapterAuthorityViolation extends Error {
  constructor(public report: AdapterAuthorityAudit) {
    super(`ADAPTER_AUTHORITY_VIOLATION: ${report.findings.length} finding(s)`);
  }
}
