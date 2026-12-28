import { ApplicationSpecification } from "./application-spec.server";

export type ApplicationTablePlan = {
  table: string;
  columns: { name: string; type: string }[];
  rls: { enabled: boolean; mode: "user_isolation" | "tenant_isolation" | "public_read"; using: string };
  grants: string[];
};

export const SAAS_ONLY_TABLES = ["plans", "subscriptions", "billing", "invoices", "crm_accounts", "tenants"] as const;

export type ApplicationDatabasePolicyResult = {
  tables: ApplicationTablePlan[];
  forbidden: string[];
  multiTenant: boolean;
};

/**
 * NEXORA — APPLICATION DATABASE POLICY (Fase 9/10).
 * Versão robusta que garante user_id/tenant_id e RLS em todas as entidades de negócio.
 */
export function ApplicationDatabasePolicy(spec: ApplicationSpecification): ApplicationDatabasePolicyResult {
  const multiTenant = spec.multiTenant;
  
  const tables = spec.entities.map<ApplicationTablePlan>((e) => {
    const isGlobal = e.ownership === ("public" as any) || e.ownership === ("system" as any);
    const mode = multiTenant ? "tenant_isolation" : "user_isolation";
    
    // Garantir colunas de sistema
    const systemColumns = [
      { name: "id", type: "uuid primary key default gen_random_uuid()" },
      { name: "created_at", type: "timestamptz default now()" },
      { name: "updated_at", type: "timestamptz default now()" }
    ];

    const ownershipColumns = isGlobal ? [] : [
      { name: "user_id", type: "uuid references auth.users(id) default auth.uid()" },
      ...(multiTenant ? [{ name: "tenant_id", type: "uuid not null" }] : [])
    ];

    // Mapeamento de tipos simplificado para o spec
    const fields = (e.fields || []).map(f => ({
      name: f.name,
      type: f.type === "string" ? "text" : (f.type === "number" ? "numeric" : f.type)
    }));

    return {
      table: e.name,
      columns: [
        ...systemColumns,
        ...ownershipColumns,
        ...fields
      ],
      rls: {
        enabled: !isGlobal,
        mode: isGlobal ? "public_read" : mode,
        using: isGlobal ? "true" : (multiTenant ? "tenant_id = (select auth.jwt() ->> 'tenant_id')::uuid" : "auth.uid() = user_id"),
      },
      grants: [
        `GRANT SELECT, INSERT, UPDATE, DELETE ON public.${e.name} TO authenticated`,
        `GRANT ALL ON public.${e.name} TO service_role`,
        ...(isGlobal ? [`GRANT SELECT ON public.${e.name} TO anon`] : [])
      ],
    };
  });

  return {
    tables,
    forbidden: multiTenant ? [] : (SAAS_ONLY_TABLES as unknown as string[]).filter((t: string) => !spec.entities.some(e => e.name === t)),
    multiTenant,
  };
}
