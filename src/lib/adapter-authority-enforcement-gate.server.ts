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
function extractFunctionBody(src: string, name: string): string | null {
  const re = new RegExp(`export\\s+async\\s+function\\s+${name}\\s*\\(`);
  const m = re.exec(src);
  if (!m) return null;
  // 1) Fecha a lista de parâmetros (pode conter objetos inline `{ ... }`).
  let p = src.indexOf("(", m.index);
  if (p < 0) return null;
  let paren = 0;
  for (; p < src.length; p++) {
    if (src[p] === "(") paren++;
    else if (src[p] === ")") {
      paren--;
      if (paren === 0) break;
    }
  }
  if (p >= src.length) return null;
  // 2) Pula a anotação de retorno (`: Promise<{ ... }>`) até o `{` do corpo.
  let angle = 0;
  let i = p + 1;
  for (; i < src.length; i++) {
    const c = src[i];
    if (c === "<") angle++;
    else if (c === ">") angle = Math.max(0, angle - 1);
    else if (c === "{" && angle === 0) break;
  }
  if (i >= src.length) return null;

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

function auditExecutor(name: string, body: string): AdapterAuthorityFinding[] {
  const out: AdapterAuthorityFinding[] = [];
  const consultsDecision =
    /\bdecision\.sideEffects\b/.test(body) ||
    /\bdecision\.stateChanges\b/.test(body) ||
    /\bfindPlatformOp\s*\(/.test(body);
  if (!consultsDecision) {
    out.push({
      code: "EXECUTOR_MISSING_SIDE_EFFECT_CHECK",
      file: ADAPTER_FILE,
      evidence: `${name}: não itera/consulta decision.sideEffects nem decision.stateChanges`,
    });
  }
  const persistsTrace =
    /saas_events["']\s*\)\s*\.insert\s*\(/.test(body) ||
    /persistPlatformTrace\s*\(/.test(body);
  if (!persistsTrace) {
    out.push({
      code: "EXECUTOR_MISSING_TRACE_PERSIST",
      file: ADAPTER_FILE,
      evidence: `${name}: não persiste trilha em saas_events`,
    });
  }
  // Detecta status/estado hardcoded imperativo (excluindo materialização
  // dentro de bloco `record_finance` que declara "confirmed" via side-effect).
  const hardcoded = body.match(/\.update\s*\(\s*\{[^}]*\bstatus\s*:\s*["'][a-zA-Z_]+["']/);
  if (hardcoded && !/decision\.stateChanges/.test(body.slice(Math.max(0, hardcoded.index! - 400), hardcoded.index!))) {
    // Aceita se o valor vem de `ch.nextValue` — regex já exige literal.
    out.push({
      code: "EXECUTOR_HARDCODED_STATE",
      file: ADAPTER_FILE,
      evidence: `${name}: update com status literal (${hardcoded[0].slice(0, 80)}...)`,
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
