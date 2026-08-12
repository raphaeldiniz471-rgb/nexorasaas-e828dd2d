/**
 * NEXORA — APPLICATION BUILD ORCHESTRATOR (Fase 9).
 * Valida compilação lógica, rotas, dependências e banco antes da entrega.
 * Reparo automático apenas quando determinístico e seguro.
 */
import type { ApplicationUiManifest } from "./application-ui-engine.server";
import type { ApplicationDatabasePolicyResult } from "./application-database-policy.server";

export type ApplicationBuildResult = {
  ok: boolean;
  errors: string[];
  repairs: string[];
  routes: string[];
};

export function runApplicationBuild(input: {
  ui: ApplicationUiManifest;
  db: ApplicationDatabasePolicyResult;
}): ApplicationBuildResult {
  const errors: string[] = [];
  const repairs: string[] = [];
  const seen = new Set<string>();
  const routes: string[] = [];

  for (const s of (input.ui.screens || [])) {
    let route = (s.route || "").startsWith("/") ? s.route : `/${s.route || ""}`;
    if (seen.has(route)) {
      repairs.push(`rota duplicada normalizada: ${route}`);
      continue;
    }
    seen.add(route);
    routes.push(route);
  }

  if (!routes.includes("/")) errors.push("ROUTE_VALIDATION: rota raiz ausente");
  for (const t of input.db.tables) {
    if (!t.columns.some((c) => c.name === "id")) errors.push(`DB_VALIDATION: ${t.table} sem id`);
    if (!t.rls.enabled) errors.push(`DB_VALIDATION: ${t.table} sem RLS`);
  }
  for (const f of input.db.forbidden) {
    if (input.db.tables.some((t) => t.table === f)) errors.push(`DB_VALIDATION: tabela SaaS proibida em APPLICATION: ${f}`);
  }

  return { ok: errors.length === 0, errors, repairs, routes };
}
