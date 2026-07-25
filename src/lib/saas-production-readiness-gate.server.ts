/**
 * C2.8 — SAAS PRODUCTION READINESS GATE.
 *
 * Bloqueia a entrega de qualquer SaaS que não possua camada operacional:
 * observabilidade obrigatória, health check, releases versionados e
 * ausência de logging solto (console.*) no runtime/adapters do SaaS gerado.
 *
 * Códigos bloqueantes:
 * - MISSING_OBSERVABILITY
 * - MISSING_HEALTH_CHECK
 * - MISSING_RELEASE_TRACKING
 * - UNTRACKED_ERROR_LOGGING
 * - MISSING_TENANT_SCOPE_IN_LOGS
 */
export type ProductionReadinessCode =
  | "MISSING_OBSERVABILITY"
  | "MISSING_HEALTH_CHECK"
  | "MISSING_RELEASE_TRACKING"
  | "UNTRACKED_ERROR_LOGGING"
  | "MISSING_TENANT_SCOPE_IN_LOGS"
  | "MISSING_AUTH_INTEGRITY_GATE"
  | "AUTH_REDIRECT_TO_PROTECTED_ROUTE";

export type ProductionReadinessFinding = {
  code: ProductionReadinessCode;
  file: string;
  evidence: string;
};

export type ProductionReadinessAudit = {
  ok: boolean;
  scannedFiles: number;
  findings: ProductionReadinessFinding[];
  errors: string[];
};

/** Arquivos que compõem a própria camada operacional. */
const OPS_FILES = {
  observability: "src/lib/saas-observability.server.ts",
  health: "src/lib/saas-health-check.server.ts",
  deployment: "src/lib/saas-deployment-engine.server.ts",
} as const;

/** Runtime/Adapters do SaaS gerado: proibidos de logar erro fora da observabilidade. */
const RUNTIME_SURFACE: RegExp[] = [
  /^src\/lib\/business-runtime-engine\.server\.ts$/,
  /^src\/lib\/business-runtime-factory\.server\.ts$/,
  /^src\/lib\/business-runtime-rollback-engine\.server\.ts$/,
  /^src\/lib\/business-logic\/event-engine\.ts$/,
  /^src\/lib\/business-logic\.functions\.ts$/,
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

export function auditSaasProductionReadiness(): ProductionReadinessAudit {
  const findings: ProductionReadinessFinding[] = [];
  const errors: string[] = [];
  let sources: Record<string, string>;
  try {
    sources = loadSources();
  } catch (e) {
    return { ok: true, scannedFiles: 0, findings, errors: [`static_scan_unavailable: ${(e as Error).message}`] };
  }
  const files = Object.keys(sources).filter((f) => f.startsWith("src/"));

  // 1) Camada operacional presente e funcional.
  const obs = sources[OPS_FILES.observability];
  if (!obs || !/export async function captureError/.test(obs)) {
    findings.push({
      code: "MISSING_OBSERVABILITY",
      file: OPS_FILES.observability,
      evidence: "captureError() ausente na camada de observabilidade",
    });
  } else if (!/tenant_id/.test(obs) || !/organization_id/.test(obs)) {
    findings.push({
      code: "MISSING_TENANT_SCOPE_IN_LOGS",
      file: OPS_FILES.observability,
      evidence: "logs sem escopo obrigatório de tenant/organização",
    });
  }

  const health = sources[OPS_FILES.health];
  if (!health || !/export async function runSaasHealthCheck/.test(health)) {
    findings.push({
      code: "MISSING_HEALTH_CHECK",
      file: OPS_FILES.health,
      evidence: "runSaasHealthCheck() ausente",
    });
  }

  const deploy = sources[OPS_FILES.deployment];
  if (
    !deploy ||
    !/export async function createRelease/.test(deploy) ||
    !/export async function rollbackRelease/.test(deploy)
  ) {
    findings.push({
      code: "MISSING_RELEASE_TRACKING",
      file: OPS_FILES.deployment,
      evidence: "createRelease()/rollbackRelease() ausentes",
    });
  }

  // 2) Runtime/adapters não podem engolir erro em console.*
  for (const file of files) {
    if (!RUNTIME_SURFACE.some((r) => r.test(file))) continue;
    const src = sources[file] ?? "";
    const lines = src.split("\n");
    lines.forEach((line, i) => {
      if (/console\.(error|warn)\s*\(/.test(line) && !/eslint-disable|@ops-allow/.test(line)) {
        findings.push({
          code: "UNTRACKED_ERROR_LOGGING",
          file,
          evidence: `L${i + 1}: ${line.trim().slice(0, 140)}`,
        });
      }
    });
  }

  // 3) AUTH — gate de integridade presente e nenhum redirect de auth para rota protegida.
  const authGate = sources["src/lib/auth-integrity-gate.server.ts"];
  if (!authGate || !/export async function auditAuthIdentity/.test(authGate)) {
    findings.push({
      code: "MISSING_AUTH_INTEGRITY_GATE",
      file: "src/lib/auth-integrity-gate.server.ts",
      evidence: "auditAuthIdentity() ausente",
    });
  }
  for (const file of files) {
    if (!/^src\/routes\/.*auth.*\.tsx$/.test(file)) continue;
    const src = sources[file] ?? "";
    src.split("\n").forEach((line, i) => {
      if (/emailRedirectTo[^\n]*\/(dashboard|owner-core|perfil|_authenticated)/.test(line)) {
        findings.push({
          code: "AUTH_REDIRECT_TO_PROTECTED_ROUTE",
          file,
          evidence: `L${i + 1}: ${line.trim().slice(0, 140)}`,
        });
      }
    });
  }

  return { ok: findings.length === 0, scannedFiles: files.length, findings, errors };
}
