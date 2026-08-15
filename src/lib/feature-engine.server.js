import { buildSemanticKpis } from "./feature-kpi-semantics.server";
import { getIntegrations, getAutomations, getAiFeatures, getRoles, } from "./master-document-accessors";
import { resolveRoleModuleAccess, permissionsForModule, } from "./role-module-authority.server";
import { canonicalTableName } from "./entity-identity";
const slugify = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const snake = (s) => slugify(s).replace(/-/g, "_");
// ─────────────────────────────────────────────────────────────────────────
// Derivadores por camada — puros, dependem apenas do MD + arquitetura.
// ─────────────────────────────────────────────────────────────────────────
function entityForModule(arch, moduleName) {
    return arch.entities.find((e) => e.origin === moduleName) ?? null;
}
function routesForModule(arch, moduleName) {
    const s = slugify(moduleName);
    return arch.routes.filter((r) => r.path === `/api/${s}` || r.path.startsWith(`/api/${s}/`));
}
function buildDatabase(moduleName, entity, roles) {
    const table = canonicalTableName(moduleName);
    const primaryRole = roles[0] ?? "admin";
    const cols = entity
        ? entity.fields.map((f) => {
            if (f === "id")
                return { name: "id", type: "uuid primary key default gen_random_uuid()" };
            if (f === "owner_id")
                return { name: "owner_id", type: "uuid references auth.users(id) on delete cascade" };
            if (f.endsWith("_at"))
                return { name: f, type: "timestamptz default now()" };
            if (f.endsWith("_ref"))
                return { name: f, type: "text" };
            return { name: f, type: "text" };
        })
        : [
            { name: "id", type: "uuid primary key default gen_random_uuid()" },
            { name: "owner_id", type: "uuid references auth.users(id) on delete cascade" },
            { name: "payload", type: "jsonb not null default '{}'::jsonb" },
            { name: "created_at", type: "timestamptz default now()" },
        ];
    const rls = [
        `CREATE POLICY "${table}_owner_select" ON public.${table} FOR SELECT TO authenticated USING (owner_id = auth.uid());`,
        `CREATE POLICY "${table}_owner_write"  ON public.${table} FOR ALL    TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());`,
        `CREATE POLICY "${table}_${slugify(primaryRole)}_admin" ON public.${table} FOR ALL TO authenticated USING (public.has_role(auth.uid(), '${primaryRole}'::app_role));`,
    ];
    const grants = [
        `GRANT SELECT, INSERT, UPDATE, DELETE ON public.${table} TO authenticated;`,
        `GRANT ALL ON public.${table} TO service_role;`,
    ];
    return {
        tables: [{
                name: table,
                columns: cols,
                indexes: [`create index if not exists ${table}_owner_idx on public.${table}(owner_id);`],
                rls,
                grants,
            }],
    };
}
function buildBackend(moduleName) {
    const s = slugify(moduleName);
    return {
        serverFns: [
            `list${s.replace(/-/g, "_")}`,
            `create${s.replace(/-/g, "_")}`,
            `update${s.replace(/-/g, "_")}`,
            `delete${s.replace(/-/g, "_")}`,
        ],
        validation: [`z.object({ id: z.string().uuid().optional(), payload: z.record(z.unknown()) })`],
        // Leituras de lista/dashboard são cacheadas por tenant (invalidada em
        // create/update/delete do próprio módulo) — estratégia de cache real.
        middleware: ["requireSupabaseAuth", "rateLimitPerUser", `cacheReadQueries:list${s.replace(/-/g, "_")}:tenant:60s`],
    };
}
function buildFrontend(moduleName) {
    const s = slugify(moduleName);
    return {
        routes: [`/${s}`, `/${s}/$id`],
        pages: [`Lista de ${moduleName}`, `Detalhes de ${moduleName}`, `Novo ${moduleName}`],
        forms: [`${moduleName} Form`, `${moduleName} Filters`],
    };
}
/** Widgets herdam a semântica dos KPIs (categoria + perfil recomendado). */
function buildDashboard(moduleName, specs) {
    const widgets = specs
        .slice()
        .sort((a, b) => a.priority - b.priority)
        .map((s) => `${s.label} (${s.category} · ${s.recommendedRole})`);
    const hasFinance = specs.some((s) => s.category === "financeiro");
    const hasOps = specs.some((s) => s.category === "operacao");
    return {
        widgets: widgets.length ? widgets : [`${moduleName} — sem KPI habilitado para os perfis declarados`],
        layout: hasFinance ? "grid" : hasOps ? "kanban" : "cards",
    };
}
/**
 * KPIs — NUNCA derivados só do nome do módulo.
 * Cadeia: perfil → autoridade → responsabilidade → verbos → contexto de negócio.
 */
function buildKpis(moduleName, permissions) {
    const specs = buildSemanticKpis(moduleName, permissions);
    return { kpis: specs.map((s) => s.label), specs };
}
/**
 * Permissões do módulo — FONTE ÚNICA: Role Module Authority (Documento Mestre).
 * Só aparecem papéis que realmente possuem o módulo, com verbos reais.
 * Nunca cria chave vazia, null ou placeholder.
 */
function buildPermissions(moduleName, access) {
    return permissionsForModule(access, moduleName);
}
function buildFlows(moduleName, roles) {
    const r = roles[0] ?? "usuário";
    return [
        `${r} acessa "${moduleName}" → lista com filtros → cria novo registro → confirma`,
        `${r} edita registro existente → salva → log de auditoria`,
        `${r} exclui registro → soft-delete → notificação`,
    ];
}
function buildAi(moduleName, aiFeatures) {
    const s = moduleName.toLowerCase();
    const relevant = aiFeatures.filter((a) => a.toLowerCase().includes(s));
    if (relevant.length)
        return relevant;
    if (!aiFeatures.length)
        return [];
    return [`Sugestões automáticas em ${moduleName} via IA (opcional)`];
}
function buildTests(moduleName) {
    return [
        `unit: validação de payload de ${moduleName}`,
        `integration: CRUD de ${moduleName} respeita RLS`,
        `e2e: usuário cria, edita e exclui ${moduleName}`,
    ];
}
function buildLogs(moduleName) {
    const s = snake(moduleName);
    return [
        `audit.${s}.created`,
        `audit.${s}.updated`,
        `audit.${s}.deleted`,
        `error.${s}.rls_violation`,
    ];
}
function buildDocs(moduleName) {
    return {
        summary: `Módulo ${moduleName} — CRUD completo, permissões por perfil, KPIs e auditoria.`,
        sections: ["Visão geral", "Entidades", "APIs", "Permissões", "Fluxos", "KPIs", "Erros comuns"],
    };
}
function buildIntegrations(moduleName, integrations) {
    const s = moduleName.toLowerCase();
    return integrations.filter((i) => {
        const t = i.toLowerCase();
        return t.includes(s) || s.includes(t);
    });
}
// ─────────────────────────────────────────────────────────────────────────
// Entry point
// ─────────────────────────────────────────────────────────────────────────
export function buildFeatureModules(md, arch) {
    const roles = getRoles(md);
    const integrations = getIntegrations(md);
    const automations = getAutomations(md);
    const aiFeatures = getAiFeatures(md);
    // Fonte única de permissões: Documento Mestre via Role Module Authority.
    const access = resolveRoleModuleAccess(md, arch.modules);
    const modules = arch.modules.map((m) => {
        const entity = entityForModule(arch, m);
        const apis = routesForModule(arch, m);
        const permissions = buildPermissions(m, access);
        const modRoles = Object.keys(permissions);
        const { kpis, specs } = buildKpis(m, permissions);
        return {
            id: slugify(m),
            name: m,
            origin: "master_document",
            database: buildDatabase(m, entity, modRoles.length ? modRoles : roles),
            backend: buildBackend(m),
            frontend: buildFrontend(m),
            apis,
            dashboard: buildDashboard(m, specs),
            kpis,
            kpiSpecs: specs,
            permissions,
            flows: [
                ...buildFlows(m, modRoles),
                ...automations.filter((a) => a.toLowerCase().includes(m.toLowerCase())),
            ],
            ai: buildAi(m, aiFeatures),
            tests: buildTests(m),
            logs: buildLogs(m),
            docs: buildDocs(m),
            integrations: buildIntegrations(m, integrations),
        };
    });
    const coverage = {
        total: modules.length,
        withDatabase: modules.filter((x) => x.database.tables.length > 0).length,
        withApis: modules.filter((x) => x.apis.length > 0).length,
        withDashboard: modules.filter((x) => x.dashboard.widgets.length > 0).length,
        withAi: modules.filter((x) => x.ai.length > 0).length,
        layersPerModule: 13,
    };
    const key = JSON.stringify(modules.map((m) => [m.id, m.database.tables[0]?.name, m.apis.length]));
    let h = 2166136261 >>> 0;
    for (let i = 0; i < key.length; i++)
        h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
    return { modules, coverage, signature: h.toString(16) };
}
/** Confere que TODA funcionalidade do MD tem módulo completo. */
export function auditFeatureEngine(out, md, arch) {
    const errors = [];
    const warnings = [];
    const declared = new Set(arch.modules.map((m) => slugify(m)));
    const built = new Set(out.modules.map((m) => m.id));
    for (const d of declared)
        if (!built.has(d))
            errors.push(`módulo do MD sem cobertura: ${d}`);
    for (const m of out.modules) {
        if (!m.database.tables.length)
            errors.push(`${m.id}: sem tabela`);
        if (!m.apis.length)
            errors.push(`${m.id}: sem APIs`);
        if (!m.frontend.pages.length)
            errors.push(`${m.id}: sem páginas`);
        if (!Object.keys(m.permissions).length)
            errors.push(`${m.id}: sem permissões`);
        if (!m.tests.length)
            warnings.push(`${m.id}: sem testes`);
    }
    if (!md.features.modules.length)
        warnings.push("MD sem funcionalidades — engine gerou 0 módulos");
    return { ok: errors.length === 0, errors, warnings };
}
