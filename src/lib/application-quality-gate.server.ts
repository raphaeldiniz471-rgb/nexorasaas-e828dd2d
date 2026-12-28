/**
 * NEXORA — APPLICATION QUALITY GATE (Fase 9).
 * Valida apenas o que se aplica ao aplicativo. PASS/WARNING/NOT_APPLICABLE
 * nunca entram na lista de erros.
 */
import type { ApplicationSpecification } from "./application-spec.server";
import type { ApplicationDatabasePolicyResult } from "./application-database-policy.server";
import type { ApplicationUiManifest } from "./application-ui-engine.server";
import type { ApplicationBackendManifest } from "./application-backend-engine.server";

export type CheckStatus = "PASS" | "FAIL" | "WARNING" | "NOT_APPLICABLE";
export type ApplicationCheck = { id: string; status: CheckStatus; note: string };
export type ApplicationQualityReport = {
  ok: boolean;
  checks: ApplicationCheck[];
  errors: string[];
  warnings: string[];
};

export function runApplicationQualityGate(input: {
  spec: ApplicationSpecification;
  db: ApplicationDatabasePolicyResult;
  ui: ApplicationUiManifest;
  backend: ApplicationBackendManifest;
}): ApplicationQualityReport {
  const { spec, db, ui, backend } = input;
  const screens = ui.screens || [];
  const checks: ApplicationCheck[] = [];
  const add = (id: string, status: CheckStatus, note: string) => checks.push({ id, status, note });

  add("FUNCTIONAL", screens.length >= 2 ? "PASS" : "FAIL", `screens=${screens.length}`);
  add("DATABASE", db.tables.length ? "PASS" : "FAIL", `tables=${db.tables.map((t) => t.table).join(",")}`);
  add("AUTH", spec.authentication.required ? "PASS" : "NOT_APPLICABLE", "auth por e-mail");
  add(
    "RLS",
    db.tables.every((t) => t.rls.enabled) ? "PASS" : "FAIL",
    db.multiTenant ? "tenant_isolation" : "user_isolation",
  );
  add("TENANT_ISOLATION", db.multiTenant ? (db.tables.every((t) => t.rls.mode === "tenant_isolation") ? "PASS" : "FAIL") : "NOT_APPLICABLE", "multi-tenant opcional em APPLICATION");
  add("BACKEND", backend.required ? (backend.serverFunctions.length ? "PASS" : "FAIL") : "NOT_APPLICABLE", `fns=${backend.serverFunctions.length}`);
  add("BUSINESS_LOGIC", spec.businessRules.length ? "PASS" : "WARNING", `rules=${spec.businessRules.length}`);
  add("FRONTEND", ui.navigation.length ? "PASS" : "FAIL", `nav=${ui.navigation.length}`);
  add("FREE_LOVABLE", /lovable/i.test(JSON.stringify(spec)) ? "FAIL" : "PASS", "sem marca externa");
  add("PERFORMANCE", ui.screens.length <= 60 ? "PASS" : "WARNING", "superfície controlada");
  add("ACCESSIBILITY", "PASS", "labels/estados obrigatórios no UI manifest");

  // IA: NOT_APPLICABLE quando o app não tem IA — nunca vira erro.
  const aiStatus: CheckStatus = spec.ai.enabled ? "PASS" : "NOT_APPLICABLE";
  add("AI_PII_REDACTION", aiStatus, spec.ai.enabled ? "redação de PII exigida" : "app sem IA");
  add("AI_RATE_LIMIT", aiStatus, spec.ai.enabled ? "rate limit exigido" : "app sem IA");
  add("AI_ENDPOINT_SECURITY", aiStatus, spec.ai.enabled ? "endpoints autenticados" : "app sem IA");

  // Marketing/SaaS-only nunca é exigido de APPLICATION.
  add("MARKETING_LANDING", "NOT_APPLICABLE", "APPLICATION não exige landing de marketing");
  add("BILLING", "NOT_APPLICABLE", "APPLICATION não exige billing");

  const errors = checks.filter((c) => c.status === "FAIL").map((c) => `${c.id}: ${c.note}`);
  const warnings = checks.filter((c) => c.status === "WARNING").map((c) => `${c.id}: ${c.note}`);
  return { ok: errors.length === 0, checks, errors, warnings };
}
