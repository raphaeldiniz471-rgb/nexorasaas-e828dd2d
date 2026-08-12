/**
 * NEXORA — APPLICATION BACKEND ENGINE (Fase 9).
 * Gera o contrato de backend do aplicativo (server functions, validação,
 * autorização). Backend só existe quando a aplicação precisa.
 */
import type { ApplicationSpecification } from "./application-spec.server";

export type ApplicationServerFn = {
  name: string;
  method: "GET" | "POST";
  entity: string;
  auth: boolean;
  validation: string[];
  authorization: string;
};

export type ApplicationBackendManifest = {
  required: boolean;
  serverFunctions: ApplicationServerFn[];
  apiRoutes: string[];
  errorHandling: "typed-result";
};

export function buildApplicationBackend(spec: ApplicationSpecification): ApplicationBackendManifest {
  if (!spec.entities.length) {
    return { required: false, serverFunctions: [], apiRoutes: [], errorHandling: "typed-result" };
  }
  const authz = spec.multiTenant ? "tenant_id = context.tenantId" : "user_id = context.userId";
  const fns: ApplicationServerFn[] = [];
  for (const e of spec.entities) {
    for (const op of ["list", "create", "update", "remove"] as const) {
      fns.push({
        name: `${op}${e.name.charAt(0).toUpperCase()}${e.name.slice(1)}`,
        method: op === "list" ? "GET" : "POST",
        entity: e.name,
        auth: spec.authentication.required,
        validation: op === "list" ? [] : e.fields.map((f) => `${f.name}:${f.type}`),
        authorization: authz,
      });
    }
  }
  return {
    required: true,
    serverFunctions: fns,
    apiRoutes: ["/api/auth", ...(spec.integrations.length ? spec.integrations.map((i) => `/api/public/${i}`) : [])],
    errorHandling: "typed-result",
  };
}
