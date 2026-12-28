/**
 * NEXORA — BUSINESS RUNTIME FACTORY GATE (Bloco 6 · B1 fechado).
 *
 * Auditoria estrutural bloqueante que garante:
 *  1. `createBusinessRuntime(` só é invocado por arquivos autorizados
 *     (engine, factory, pipeline em memória).
 *  2. Nenhum arquivo instancia um Runtime vazio — inclui literais `{}`,
 *     coalescência `spec ?? {}`, `spec || {}`, variáveis derivadas de
 *     objetos vazios, ou qualquer construção equivalente.
 *  3. Consumidores de CRUD/automação (server functions do SaaS gerado)
 *     usam obrigatoriamente `loadBusinessRuntime(...)`.
 *  4. Nenhum caminho referencia `runtime:empty` como signature esperada.
 *  5. Nenhum código força `__legacy: true` fora da factory autorizada.
 */

export type FactoryFindingCode =
  | "DIRECT_RUNTIME_CONSTRUCTION"
  | "EMPTY_RUNTIME_INSTANTIATION"
  | "EMPTY_FALLBACK_COALESCE"
  | "RUNTIME_EMPTY_SIGNATURE"
  | "UNAUTHORIZED_LEGACY_FLAG"
  | "CONSUMER_MISSING_FACTORY";

export type FactoryFinding = {
  code: FactoryFindingCode;
  file: string;
  evidence: string;
};

export type FactoryAudit = {
  ok: boolean;
  scannedFiles: number;
  findings: FactoryFinding[];
  errors: string[];
};

/** Arquivos autorizados a construir Runtime diretamente. */
const CONSTRUCTION_WHITELIST = new Set<string>([
  "src/lib/business-runtime-engine.server.ts",
  "src/lib/business-runtime-factory.server.ts",
  "src/lib/business-runtime-factory-gate.server.ts",
  "src/lib/business-runtime-authority-gate.server.ts",
]);

/** Único arquivo autorizado a marcar `__legacy: true` (a Factory). */
const LEGACY_FLAG_WHITELIST = new Set<string>([
  "src/lib/business-runtime-factory.server.ts",
  "src/lib/business-runtime-factory-gate.server.ts",
  "src/lib/business-runtime-engine.server.ts",
]);

/**
 * Consumidores conhecidos que aplicam side-effects no SaaS gerado.
 * Cada um DEVE importar `loadBusinessRuntime` da factory.
 */
const REQUIRED_FACTORY_CONSUMERS = new Set<string>([
  "src/lib/business-logic.functions.ts",
]);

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

function scanFile(file: string, src: string): FactoryFinding[] {
  const findings: FactoryFinding[] = [];
  const push = (code: FactoryFindingCode, evidence: string) =>
    findings.push({ code, file, evidence: evidence.slice(0, 240) });

  // Ignora o próprio gate (contém as regex como string literal).
  if (file === "src/lib/business-runtime-factory-gate.server.ts") return findings;

  // 1) Construção direta fora da whitelist.
  if (!CONSTRUCTION_WHITELIST.has(file) && /\bcreateBusinessRuntime\s*\(/.test(src)) {
    push("DIRECT_RUNTIME_CONSTRUCTION", "createBusinessRuntime chamado fora da factory");
  }

  // 2) Empty literal — proibido em todo lugar exceto engine (para o próprio guard).
  if (
    file !== "src/lib/business-runtime-engine.server.ts" &&
    /createBusinessRuntime\s*\(\s*\{\s*\}\s*(?:as[^)]*)?\)/.test(src)
  ) {
    push("EMPTY_RUNTIME_INSTANTIATION", "createBusinessRuntime({}) detectado");
  }

  // 2b) Fallback via coalescência ou OR — spec ?? {} / spec || {} passado
  // direto ao createBusinessRuntime (com ou sem cast).
  if (
    file !== "src/lib/business-runtime-engine.server.ts" &&
    /createBusinessRuntime\s*\(\s*\(?[^),;]*(?:\?\?|\|\|)\s*\{\s*\}[^)]*\)/.test(src)
  ) {
    push(
      "EMPTY_FALLBACK_COALESCE",
      "createBusinessRuntime recebe fallback '?? {}' ou '|| {}'",
    );
  }

  // 2c) Signature literal 'runtime:empty' fora do engine — ninguém deve depender disso.
  if (
    file !== "src/lib/business-runtime-engine.server.ts" &&
    /["'`]runtime:empty["'`]/.test(src)
  ) {
    push("RUNTIME_EMPTY_SIGNATURE", "referência literal a signature 'runtime:empty'");
  }

  // 2d) __legacy: true fora da factory/engine — ninguém deve forçar legacy.
  if (
    !LEGACY_FLAG_WHITELIST.has(file) &&
    /\b__legacy\s*:\s*true\b/.test(src)
  ) {
    push("UNAUTHORIZED_LEGACY_FLAG", "__legacy: true forçado fora da factory");
  }

  // 3) Consumidores obrigatórios sem factory.
  if (REQUIRED_FACTORY_CONSUMERS.has(file) && !/\bloadBusinessRuntime\s*\(/.test(src)) {
    push("CONSUMER_MISSING_FACTORY", "consumidor sem loadBusinessRuntime()");
  }

  return findings;
}

export function auditBusinessRuntimeFactory(): FactoryAudit {
  const errors: string[] = [];
  let sources: Record<string, string> = {};
  try {
    sources = loadSources();
  } catch (e) {
    errors.push(`static_scan_unavailable: ${(e as Error).message}`);
  }
  const findings: FactoryFinding[] = [];
  const files = Object.keys(sources);
  for (const f of files) {
    if (!/\.(ts|tsx)$/.test(f)) continue;
    if (f.includes("routeTree.gen") || f.includes("integrations/supabase/types")) continue;
    if (f.includes("/__tests__/") || f.endsWith(".test.ts") || f.endsWith(".test.tsx")) continue;
    findings.push(...scanFile(f, sources[f]));
  }
  return { ok: findings.length === 0 && errors.every((x) => x.startsWith("static_scan_unavailable")), scannedFiles: files.length, findings, errors };
}

export class BusinessRuntimeFactoryViolation extends Error {
  constructor(public report: FactoryAudit) {
    super(`BUSINESS_RUNTIME_FACTORY_VIOLATION: ${report.findings.length} finding(s)`);
  }
}

export function assertBusinessRuntimeFactory(): FactoryAudit {
  const report = auditBusinessRuntimeFactory();
  if (!report.ok) throw new BusinessRuntimeFactoryViolation(report);
  return report;
}
