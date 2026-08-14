export const SAAS_ONLY_TABLES = ["plans", "subscriptions", "billing", "invoices", "crm_accounts", "tenants"];
/**
 * NEXORA — APPLICATION DATABASE POLICY (Fase 9/10).
 * Versão robusta que garante user_id/tenant_id e RLS em todas as entidades de negócio.
 */
export function ApplicationDatabasePolicy(spec) {
    const multiTenant = spec.multiTenant;
    const tables = spec.entities.map((e) => {
        const isGlobal = e.ownership === "public" || e.ownership === "system";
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
        forbidden: multiTenant ? [] : SAAS_ONLY_TABLES.filter((t) => !spec.entities.some(e => e.name === t)),
        multiTenant,
    };
}
