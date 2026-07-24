/**
 * NEXORA — DATABASE SINGLE SOURCE GATE (Bloco 3).
 *
 * Bloqueia entrega/regeneração quando o Database Manifest não foi
 * projetado a partir de `ExecutableRule[]` (via
 * `projectBusinessRulesFromExecutable`). Em modo LEGACY (sem
 * executableRules), libera com warning.
 *
 * Verificações:
 *  - `spec.database.builtFrom === "executable_rules"` quando existem
 *    `spec.executableRules` e projeção oficial em `spec.businessRules`.
 *  - `spec.databaseSource === "executable_rules"` (marcador do pipeline).
 *  - Assinatura da projeção casa com `spec.executableRules.signature`.
 *  - Rastreabilidade: cada tabela de domínio possui `trace` com
 *    `executionId` e `sourceExecutableRule`.
 */
import type { BusinessRuleExecutionOutput } from "./business-rule-execution-engine.server";
import type { ProjectedBusinessRulesOutput } from "./executable-rule-projections.server";
import type { DatabaseManifest } from "./database-engine.server";

export type DatabaseSingleSourceReport = {
  ok: boolean;
  mode: "executable_rules" | "legacy" | "absent";
  errors: string[];
  warnings: string[];
  signature: string | null;
  untracedTables: string[];
};

export type DatabaseSingleSourceInput = {
  executableRules?: BusinessRuleExecutionOutput | null;
  businessRules?: ProjectedBusinessRulesOutput | null;
  database?: DatabaseManifest | null;
  databaseSource?: "executable_rules" | "legacy";
};

export function auditDatabaseSingleSource(
  spec: DatabaseSingleSourceInput,
): DatabaseSingleSourceReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const untraced: string[] = [];

  if (!spec.database) {
    return { ok: true, mode: "absent", errors, warnings, signature: null, untracedTables: [] };
  }

  if (!spec.executableRules) {
    warnings.push("executable_rules_absent: modo LEGACY (projeto antigo)");
    return { ok: true, mode: "legacy", errors, warnings, signature: null, untracedTables: [] };
  }

  const src = spec.databaseSource ?? spec.database.builtFrom;
  if (src !== "executable_rules" || spec.database.builtFrom !== "executable_rules") {
    errors.push(
      `DATABASE_USING_RAW_RULES: database.builtFrom=${spec.database.builtFrom} databaseSource=${spec.databaseSource ?? "unset"}`,
    );
  }

  if (
    spec.executableRules &&
    spec.database.executionSignature &&
    spec.database.executionSignature !== spec.executableRules.signature
  ) {
    errors.push("DATABASE_PROJECTION_SIGNATURE_MISMATCH: assinatura não bate com executableRules");
  }

  if (spec.businessRules?.__executionSignature && spec.database.executionSignature &&
      spec.businessRules.__executionSignature !== spec.database.executionSignature) {
    errors.push("DATABASE_PROJECTION_DESYNC: database e businessRules divergem em executionSignature");
  }

  const domainOrigins = new Set(
    (spec.database.tables ?? [])
      .filter((t) => !spec.database!.integrationTables.includes(t.name)
                 && !spec.database!.historyTables.includes(t.name)
                 && !/_link$/.test(t.name))
      .map((t) => t.name),
  );
  for (const t of spec.database.tables ?? []) {
    if (!domainOrigins.has(t.name)) continue;
    if (!t.trace || t.trace.origin !== "executable_rules" || !t.trace.executionId) {
      untraced.push(t.name);
    }
  }
  if (untraced.length) {
    errors.push(`DATABASE_TRACE_MISSING: ${untraced.slice(0, 5).join(", ")}${untraced.length > 5 ? "…" : ""}`);
  }

  return {
    ok: errors.length === 0,
    mode: "executable_rules",
    errors,
    warnings,
    signature: spec.executableRules.signature,
    untracedTables: untraced,
  };
}

export class DatabaseSingleSourceViolation extends Error {
  readonly code = "DATABASE_SINGLE_SOURCE_VIOLATION";
  readonly stage: string;
  readonly report: DatabaseSingleSourceReport;
  constructor(stage: string, report: DatabaseSingleSourceReport) {
    super(`[${stage}] database single-source violation: ${report.errors.join(" | ")}`);
    this.stage = stage;
    this.report = report;
  }
}

export function assertDatabaseSingleSource(
  spec: DatabaseSingleSourceInput,
  stage: string,
): DatabaseSingleSourceReport {
  const report = auditDatabaseSingleSource(spec);
  if (!report.ok) throw new DatabaseSingleSourceViolation(stage, report);
  return report;
}
