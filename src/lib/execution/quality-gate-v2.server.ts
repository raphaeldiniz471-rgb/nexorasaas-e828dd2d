/**
 * NEXORA EXECUTION ENGINE V1 — QUALITY GATE V2.
 *
 * Duas categorias: STATIC_VALIDATION e EXECUTION_VALIDATION.
 * APPROVED só existe com evidência real de execução. Não há auto-aprovação
 * após tentativas malsucedidas.
 */
import type { ApplicationContract } from "./contract";
import type { ExecutionStepResult } from "./execution-record.server";

export type GateCheck = {
  id: string;
  category: "STATIC_VALIDATION" | "EXECUTION_VALIDATION";
  status: "PASS" | "FAIL" | "NOT_APPLICABLE" | "UNVERIFIED";
  note: string;
};

export type QualityGateV2Report = {
  approved: boolean;
  executionVerified: boolean;
  staticOk: boolean;
  checks: GateCheck[];
  errors: string[];
  unverified: string[];
};

const CRITICAL_STAGES = ["install", "typecheck", "build", "test", "runtime", "smoke"] as const;

export function runQualityGateV2(input: {
  contract: ApplicationContract;
  steps: ExecutionStepResult[];
  files: { path: string }[];
}): QualityGateV2Report {
  const { contract, steps, files } = input;
  const checks: GateCheck[] = [];
  const stat = (id: string, ok: boolean, note: string) =>
    checks.push({ id, category: "STATIC_VALIDATION", status: ok ? "PASS" : "FAIL", note });

  // ── STATIC ───────────────────────────────────────────────────────────────
  stat("CONTRACT", contract.version === 1 && contract.entities.length > 0, `entities=${contract.entities.length}`);
  stat("SCHEMA", contract.entities.every((e) => e.fields.length > 0), "toda entidade tem campos");
  stat("ROUTES", contract.routes.some((r) => r.path === "/"), `routes=${contract.routes.length}`);
  stat("FILES", files.length > 0, `files=${files.length}`);
  stat(
    "RELATIONS",
    contract.relations.every((r) => contract.entities.some((e) => e.name === r.to)),
    `relations=${contract.relations.length}`,
  );
  stat("PERMISSIONS", contract.permissions.length > 0, `permissions=${contract.permissions.length}`);
  stat(
    "RLS",
    contract.entities.filter((e) => e.ownership !== "public").every((e) => e.rls.enabled),
    "RLS obrigatório em entidades de negócio",
  );
  stat("COMPONENTS", contract.components.length > 0, `components=${contract.components.length}`);
  stat("CONFIG", contract.environmentVariables.length > 0, "variáveis de ambiente declaradas");

  // ── EXECUTION ────────────────────────────────────────────────────────────
  const migration = steps.find((s) => s.stage === "migration");
  for (const stage of CRITICAL_STAGES) {
    const s = steps.find((x) => x.stage === stage);
    const status: GateCheck["status"] = !s
      ? "UNVERIFIED"
      : s.status === "PASSED"
        ? "PASS"
        : s.status === "FAILED"
          ? "FAIL"
          : s.status === "SKIPPED"
            ? "NOT_APPLICABLE"
            : "UNVERIFIED";
    checks.push({
      id: stage.toUpperCase(),
      category: "EXECUTION_VALIDATION",
      status,
      note: s ? `${s.status}${s.exitCode != null ? ` exit=${s.exitCode}` : ""}` : "etapa não executada",
    });
  }
  checks.push({
    id: "MIGRATION",
    category: "EXECUTION_VALIDATION",
    status: !migration ? "UNVERIFIED" : migration.status === "PASSED" ? "PASS" : migration.status === "SKIPPED" ? "NOT_APPLICABLE" : "FAIL",
    note: migration?.stderr || migration?.stdout || "migration não executada",
  });

  const errors = checks.filter((c) => c.status === "FAIL").map((c) => `${c.id}: ${c.note}`);
  const unverified = checks.filter((c) => c.status === "UNVERIFIED").map((c) => c.id);
  const staticOk = !checks.some((c) => c.category === "STATIC_VALIDATION" && c.status === "FAIL");
  const executionChecks = checks.filter((c) => c.category === "EXECUTION_VALIDATION");
  const executionVerified =
    executionChecks.every((c) => c.status !== "FAIL" && c.status !== "UNVERIFIED") &&
    executionChecks.some((c) => c.status === "PASS");

  return {
    approved: staticOk && executionVerified,
    executionVerified,
    staticOk,
    checks,
    errors,
    unverified,
  };
}
