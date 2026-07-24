/**
 * NEXORA — BUSINESS RUNTIME FACTORY GATE (Bloco 6).
 *
 * Auditoria estrutural bloqueante que garante:
 *  1. `createBusinessRuntime(` só é invocado por arquivos autorizados
 *     (engine, factory, pipeline em memória).
 *  2. Nenhum arquivo instancia um Runtime vazio (`createBusinessRuntime({})`).
 *  3. Consumidores de CRUD/automação (server functions do SaaS gerado)
 *     usam obrigatoriamente `loadBusinessRuntime(...)`.
 */

export type FactoryFindingCode =
  | "DIRECT_RUNTIME_CONSTRUCTION"
  | "EMPTY_RUNTIME_INSTANTIATION"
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
  "src/lib/saas-pipeline.server.ts",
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
    findings.push({ code, file, evidence: evidence.slice(0, 200) });

  // Ignora o próprio gate (contém as regex como string literal).
  if (file === "src/lib/business-runtime-factory-gate.server.ts") return findings;

  // 1) Construção direta fora da whitelist.
  if (!CONSTRUCTION_WHITELIST.has(file) && /\bcreateBusinessRuntime\s*\(/.test(src)) {
    push("DIRECT_RUNTIME_CONSTRUCTION", "createBusinessRuntime chamado fora da factory");
  }

  // 2) Runtime vazio — proibido em qualquer lugar exceto gate/factory testes.
  if (
    file !== "src/lib/business-runtime-engine.server.ts" &&
    /createBusinessRuntime\s*\(\s*\{\s*\}\s*(?:as[^)]*)?\)/.test(src)
  ) {
    push("EMPTY_RUNTIME_INSTANTIATION", "createBusinessRuntime({}) detectado");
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
    errors.push(`glob_failed: ${(e as Error).message}`);
  }
  const findings: FactoryFinding[] = [];
  const files = Object.keys(sources);
  for (const f of files) {
    if (!/\.(ts|tsx)$/.test(f)) continue;
    if (f.includes("routeTree.gen") || f.includes("integrations/supabase/types")) continue;
    findings.push(...scanFile(f, sources[f]));
  }
  return { ok: findings.length === 0 && errors.length === 0, scannedFiles: files.length, findings, errors };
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
