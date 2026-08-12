/**
 * NEXORA — APPLICATION DATABASE POLICY (Fase 9).
 * Contrato de banco exclusivo de APPLICATION: deriva tabelas das entidades reais.
 * Nunca injeta tabelas de SaaS (tenants, plans, subscriptions, billing, crm_*)
 * a menos que o aplicativo seja explicitamente multi-tenant.
 */
import type { ApplicationSpecification } from "./application-spec.server";

export const SAAS_ONLY_TABLES = ["plans", "subscriptions", "billing", "invoices", "crm_accounts", "tenants"] as const;

export type OwnershipModel = "USER_SCOPED" | "TENANT_SCOPED" | "GLOBAL" | "SYSTEM_SCOPED";

export type ApplicationTablePlan = {
  table: string;
  columns: { name: string; type: string }[];
  rls: { enabled: boolean; mode: "user_isolation" | "tenant_isolation" | "public_read"; using: string };
  grants: string[];
};

export type ApplicationDatabasePolicyResult = {
  tables: ApplicationTablePlan[];
  forbidden: string[];
  multiTenant: boolean;
};

export function ApplicationDatabasePolicy(spec: ApplicationSpecification): ApplicationDatabasePolicyResult {
  const multiTenant = spec.multiTenant;
  const tables = spec.entities.map<ApplicationTablePlan>((e) => {
    const isGlobal = e.ownership === "public";
    const mode = multiTenant ? "tenant_isolation" : "user_isolation";
    
    return {
      table: e.name,
      columns: [
        { name: "id", type: "uuid pk" },
        ...(isGlobal ? [] : [
          { name: "user_id", type: "uuid not null" },
          ...(multiTenant ? [{ name: "tenant_id", type: "uuid not null" }] : [])
        ]),
        ...e.fields,
        { name: "created_at", type: "timestamptz default now()" },
      ],
      rls: {
        enabled: !isGlobal,
        mode: isGlobal ? "public_read" : mode,
        using: isGlobal ? "true" : (multiTenant ? "tenant_id = current_tenant_id()" : "auth.uid() = user_id"),
      },
      grants: [
        `GRANT SELECT${isGlobal ? "" : ", INSERT, UPDATE, DELETE"} ON public.%t TO ${isGlobal ? "anon, authenticated" : "authenticated"}`,
        "GRANT ALL ON public.%t TO service_role"
      ],
    };
  });

  return {
    tables,
    forbidden: multiTenant ? [] : SAAS_ONLY_TABLES.filter((t) => !spec.database.entities.includes(t)),
    multiTenant,
  };
}
