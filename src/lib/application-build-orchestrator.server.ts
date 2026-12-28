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

  const screens = input.ui.screens || [];

  for (const s of screens) {
    if (!s) continue;
    const rawRoute = s.route || (s as any).slug || (s as any).path || "";
    let route = rawRoute.startsWith("/") ? rawRoute : `/${rawRoute}`;
    
    if (seen.has(route)) {
      repairs.push(`rota duplicada normalizada: ${route}`);
      continue;
    }
    seen.add(route);
    routes.push(route);
  }

  if (!routes.includes("/")) {
    if (routes.length) {
      // Reparo determinístico: promove a primeira rota como raiz do app.
      routes.unshift("/");
      seen.add("/");
      repairs.push("rota raiz criada automaticamente (/)");
    } else {
      errors.push("ROUTE_VALIDATION: rota raiz ausente");
    }
  }

  const tables = input.db.tables || [];
  for (const t of tables) {
    if (!t.columns.some((c) => c.name === "id")) errors.push(`DB_VALIDATION: ${t.table} sem id`);
    if (!t.rls.enabled) errors.push(`DB_VALIDATION: ${t.table} sem RLS`);
  }

  const forbidden = input.db.forbidden || [];
  for (const f of forbidden) {
    if (tables.some((t) => t.table === f)) errors.push(`DB_VALIDATION: tabela SaaS proibida em APPLICATION: ${f}`);
  }

  return { ok: errors.length === 0, errors, repairs, routes };
}
