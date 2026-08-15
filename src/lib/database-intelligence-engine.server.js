import { schemaSlug, schemaJustified, } from "./schema.manifest";
const TENANT = "tenant_id";
const TYPE_MAP = {
    text: "text",
    long_text: "text",
    number: "numeric",
    money: "numeric",
    date: "date",
    datetime: "timestamptz",
    boolean: "boolean",
    enum: "text",
    reference: "uuid",
};
function hash(input) {
    let h = 2166136261;
    for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
}
function tableFor(entityKey) {
    return schemaSlug(entityKey);
}
/** Campos que denotam movimentação financeira (origem de tabela de pagamentos). */
function hasMoney(entity) {
    return entity.fields.some((f) => f.type === "money");
}
/** Campos que denotam composição por itens (origem de tabela de itens). */
function hasItems(entity, runtime) {
    return runtime.relationships.some((r) => r.from === entity.key && r.type === "many_to_many");
}
// ─────────────────────────────────────────────────────────────────────────
// Schema Reasoning Layer + geração do Schema Manifest
// ─────────────────────────────────────────────────────────────────────────
export function buildSchemaManifest(runtime, blueprint, architecture) {
    if (!runtime || !runtime.entities.length)
        return null;
    const reasoningHistory = [];
    const ask = (stage, question, decision, why, evidence) => reasoningHistory.push({ stage, question, decision, why, evidence });
    const tables = [];
    const columns = [];
    const constraints = [];
    const relationships = [];
    const indexes = [];
    const triggers = [];
    const policies = [];
    const migrations = [];
    const push = (t) => {
        tables.push(t);
        columns.push(...t.columns);
    };
    const infraColumns = (tableName, why, evidence) => {
        const base = [
            { name: "id", type: "uuid", nullable: false, default: "gen_random_uuid()", sourceField: null, why: `Chave primária estável de ${tableName}.`, evidence },
            { name: TENANT, type: "uuid", nullable: false, sourceField: null, why: `Isolamento multi-tenant obrigatório em ${tableName}.`, evidence },
            { name: "organization_id", type: "uuid", nullable: false, sourceField: null, why: `Vincula ${tableName} à organização proprietária.`, evidence },
            { name: "owner_id", type: "uuid", nullable: false, sourceField: null, why: `Permite escopo "own": cada usuário acessa apenas seus registros.`, evidence },
            { name: "created_at", type: "timestamptz", nullable: false, default: "now()", sourceField: null, why: `Auditoria temporal de ${tableName}.`, evidence },
            { name: "updated_at", type: "timestamptz", nullable: false, default: "now()", sourceField: null, why: `Rastreio da última alteração de ${tableName}.`, evidence },
        ];
        return base.map((c) => ({ ...c, why: c.why || why }));
    };
    const tenantInfra = (table, evidence) => {
        indexes.push({
            name: `idx_${table}_${TENANT}`,
            table,
            columns: [TENANT],
            unique: false,
            why: `Toda consulta de ${table} filtra por tenant — índice evita varredura completa.`,
            evidence,
        });
        triggers.push({
            name: `trg_${table}_updated_at`,
            table,
            timing: "BEFORE",
            event: "UPDATE",
            fn: "public.touch_updated_at()",
            why: `Mantém updated_at coerente em ${table} sem depender da aplicação.`,
            evidence,
        });
        constraints.push({
            kind: "not_null",
            table,
            columns: [TENANT, "organization_id", "owner_id"],
            why: `Registro de ${table} sem tenant/organização/dono quebra o isolamento.`,
            evidence,
        });
    };
    /* 1. Tabelas principais — uma por entidade do Business Runtime -------- */
    for (const e of runtime.entities) {
        const name = tableFor(e.key);
        ask("table", `Qual estrutura de dados suporta o comportamento de ${e.label}?`, `tabela ${name}`, e.purpose, e.evidence);
        const cols = infraColumns(name, e.purpose, e.evidence);
        for (const f of e.fields) {
            const colName = schemaSlug(f.name);
            if (cols.some((c) => c.name === colName))
                continue;
            const col = {
                name: colName,
                type: TYPE_MAP[f.type],
                nullable: !f.required,
                sourceField: `${e.key}.${f.name}`,
                why: `${f.label} é campo operacional de ${e.label} (${f.why}).`,
                evidence: f.evidence.length ? f.evidence : e.evidence,
            };
            if (f.type === "reference" && f.references) {
                col.references = { table: tableFor(f.references), column: "id", onDelete: "cascade" };
                constraints.push({
                    kind: "foreign_key",
                    table: name,
                    columns: [colName],
                    expression: `REFERENCES public.${tableFor(f.references)}(id) ON DELETE CASCADE`,
                    why: `${e.label} só existe vinculado a ${f.references} — integridade referencial obrigatória.`,
                    evidence: col.evidence,
                });
                indexes.push({
                    name: `idx_${name}_${colName}`,
                    table: name,
                    columns: [colName],
                    unique: false,
                    why: `Listagens de ${e.label} filtram por ${f.label} — relacionamento crítico.`,
                    evidence: col.evidence,
                });
                relationships.push({
                    from: name,
                    to: tableFor(f.references),
                    kind: "1:N",
                    column: colName,
                    why: `Cada ${f.references} possui múltiplos registros de ${e.label}.`,
                    evidence: col.evidence,
                });
            }
            if (f.required) {
                constraints.push({
                    kind: "not_null",
                    table: name,
                    columns: [colName],
                    why: `${f.label} é obrigatório: ${f.why}`,
                    evidence: col.evidence,
                });
            }
            cols.push(col);
        }
        // Ciclo de vida → coluna status + CHECK de domínio.
        if (e.lifecycle.length) {
            const allowed = e.lifecycle.map((s) => schemaSlug(s));
            cols.push({
                name: "status",
                type: "text",
                nullable: false,
                default: `'${allowed[0]}'`,
                sourceField: `${e.key}.lifecycle`,
                why: `${e.label} possui ciclo de vida operacional e o estado precisa ser persistido.`,
                evidence: e.evidence,
            });
            constraints.push({
                kind: "check",
                table: name,
                columns: ["status"],
                expression: `status IN (${allowed.map((a) => `'${a}'`).join(", ")})`,
                why: `Somente os estados definidos pelo Business Runtime são válidos para ${e.label}.`,
                evidence: e.evidence,
            });
            indexes.push({
                name: `idx_${name}_status`,
                table: name,
                columns: [TENANT, "status"],
                unique: false,
                why: `Painéis de ${e.label} filtram por estado dentro do tenant.`,
                evidence: e.evidence,
            });
        }
        push({
            name,
            sourceEntity: e.key,
            purpose: e.purpose,
            columns: cols,
            primaryKey: ["id"],
            rlsEnabled: true,
            tenantColumn: TENANT,
            why: `Entidade ${e.label} do Business Runtime precisa de persistência própria.`,
            evidence: e.evidence,
        });
        tenantInfra(name, e.evidence);
    }
    /* 2. Tabelas derivadas — itens e pagamentos exigidos pela operação ---- */
    for (const e of runtime.entities) {
        const base = tableFor(e.key);
        if (hasItems(e, runtime)) {
            const itemsTable = `${base}_items`;
            const targets = runtime.relationships.filter((r) => r.from === e.key && r.type === "many_to_many");
            const evidence = targets.flatMap((r) => r.evidence).slice(0, 4);
            ask("derived_table", `${e.label} é composto por itens — onde esses itens são persistidos?`, `tabela ${itemsTable}`, `${e.label} consome itens de ${targets.map((t) => t.to).join(", ")} e cada item precisa de quantidade e preço próprios.`, evidence);
            const target = tableFor(targets[0].to);
            const cols = [
                ...infraColumns(itemsTable, `Itens de ${e.label}.`, evidence),
                { name: `${base}_id`, type: "uuid", nullable: false, sourceField: `${e.key}.id`, references: { table: base, column: "id", onDelete: "cascade" }, why: `Cada item pertence a um registro de ${e.label}.`, evidence },
                { name: `${target}_id`, type: "uuid", nullable: false, sourceField: `${targets[0].to}.id`, references: { table: target, column: "id", onDelete: "restrict" }, why: `O item referencia o catálogo ${targets[0].to}.`, evidence },
                { name: "quantity", type: "numeric", nullable: false, default: "1", sourceField: null, why: `Quantidade é indispensável para calcular o total de ${e.label}.`, evidence },
                { name: "unit_price", type: "numeric", nullable: false, default: "0", sourceField: null, why: `Preço unitário congelado no momento da operação.`, evidence },
            ];
            push({
                name: itemsTable,
                sourceEntity: e.key,
                derivedFrom: base,
                purpose: `Itens que compõem cada registro de ${e.label}.`,
                columns: cols,
                primaryKey: ["id"],
                rlsEnabled: true,
                tenantColumn: TENANT,
                why: `Relacionamento N:N entre ${e.label} e catálogo exige tabela de junção com dados próprios.`,
                evidence,
            });
            tenantInfra(itemsTable, evidence);
            constraints.push({ kind: "foreign_key", table: itemsTable, columns: [`${base}_id`], expression: `REFERENCES public.${base}(id) ON DELETE CASCADE`, why: `Item órfão de ${e.label} é dado inválido.`, evidence }, { kind: "foreign_key", table: itemsTable, columns: [`${target}_id`], expression: `REFERENCES public.${target}(id) ON DELETE RESTRICT`, why: `Item precisa apontar para um registro real do catálogo.`, evidence }, { kind: "check", table: itemsTable, columns: ["quantity"], expression: "quantity > 0", why: `Item com quantidade zero ou negativa não existe na operação.`, evidence }, { kind: "unique", table: itemsTable, columns: [`${base}_id`, `${target}_id`], why: `O mesmo item não pode ser lançado duas vezes no mesmo ${e.label}.`, evidence });
            indexes.push({ name: `idx_${itemsTable}_${base}`, table: itemsTable, columns: [`${base}_id`], unique: false, why: `Carregar os itens de um ${e.label} é a consulta mais frequente da operação.`, evidence });
            for (const t of targets) {
                relationships.push({
                    from: base,
                    to: tableFor(t.to),
                    kind: "N:N",
                    column: `${base}_id`,
                    junction: itemsTable,
                    why: t.why,
                    evidence: t.evidence,
                });
            }
        }
        if (hasMoney(e)) {
            const payTable = `${base}_payments`;
            const evidence = e.evidence;
            ask("derived_table", `${e.label} depende de pagamento — como o pagamento é rastreado?`, `tabela ${payTable}`, `${e.label} movimenta dinheiro e o pagamento tem ciclo próprio (pending → paid → cancelled).`, evidence);
            const cols = [
                ...infraColumns(payTable, `Pagamentos de ${e.label}.`, evidence),
                { name: `${base}_id`, type: "uuid", nullable: false, sourceField: `${e.key}.id`, references: { table: base, column: "id", onDelete: "cascade" }, why: `Todo pagamento pertence a um registro de ${e.label}.`, evidence },
                { name: "amount", type: "numeric", nullable: false, default: "0", sourceField: null, why: `Valor pago é o dado central do pagamento.`, evidence },
                { name: "status", type: "text", nullable: false, default: "'pending'", sourceField: null, why: `Pagamento só pode assumir estados válidos da operação.`, evidence },
                { name: "paid_at", type: "timestamptz", nullable: true, sourceField: null, why: `Data da confirmação é exigida para conciliação financeira.`, evidence },
            ];
            push({
                name: payTable,
                sourceEntity: e.key,
                derivedFrom: base,
                purpose: `Pagamentos vinculados a ${e.label}.`,
                columns: cols,
                primaryKey: ["id"],
                rlsEnabled: true,
                tenantColumn: TENANT,
                why: `Regra de negócio exige valor confirmado antes de concluir ${e.label}.`,
                evidence,
            });
            tenantInfra(payTable, evidence);
            constraints.push({ kind: "foreign_key", table: payTable, columns: [`${base}_id`], expression: `REFERENCES public.${base}(id) ON DELETE CASCADE`, why: `Pagamento sem ${e.label} não tem significado.`, evidence }, { kind: "check", table: payTable, columns: ["status"], expression: "status IN ('pending', 'paid', 'cancelled')", why: `Status de pagamento fora do domínio corrompe o financeiro.`, evidence }, { kind: "check", table: payTable, columns: ["amount"], expression: "amount >= 0", why: `Valor negativo não representa um pagamento válido.`, evidence });
            indexes.push({ name: `idx_${payTable}_status`, table: payTable, columns: [TENANT, "status"], unique: false, why: `Conciliação financeira filtra pagamentos pendentes do tenant.`, evidence });
            relationships.push({ from: payTable, to: base, kind: "1:N", column: `${base}_id`, why: `Cada ${e.label} pode ter múltiplos pagamentos.`, evidence });
        }
    }
    /* 3. Políticas RLS — derivadas da matriz de permissões do Runtime ----- */
    const tableNames = new Set(tables.map((t) => t.name));
    for (const p of runtime.permissions) {
        const base = tableFor(p.entity);
        if (!tableNames.has(base))
            continue;
        const scoped = tables.filter((t) => t.name === base || t.derivedFrom === base);
        for (const t of scoped) {
            const using = p.scope === "own"
                ? `${TENANT} IN (SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()) AND owner_id = auth.uid()`
                : `public.is_tenant_member(${TENANT}, auth.uid())`;
            const command = p.actions.includes("delete")
                ? "ALL"
                : p.actions.includes("update")
                    ? "ALL"
                    : p.actions.includes("create")
                        ? "INSERT"
                        : "SELECT";
            policies.push({
                name: `${t.name}_${schemaSlug(p.role)}_${p.scope}`,
                table: t.name,
                command: command,
                role: "authenticated",
                businessRole: p.role,
                scope: p.scope,
                using,
                withCheck: command === "SELECT" ? undefined : `${using} AND owner_id = auth.uid()`,
                why: `${p.role} ${p.scope === "own" ? "acessa somente os próprios registros" : "acessa os dados da organização"} de ${p.entity}: ${p.why}`,
                evidence: p.evidence,
            });
        }
    }
    /* 4. Migrações -------------------------------------------------------- */
    for (const t of tables) {
        const colSql = t.columns
            .map((c) => `  ${c.name} ${c.type}${c.nullable ? "" : " NOT NULL"}${c.default ? ` DEFAULT ${c.default}` : ""}`)
            .join(",\n");
        const tChecks = constraints.filter((c) => c.table === t.name && c.kind === "check");
        const tUniques = constraints.filter((c) => c.table === t.name && c.kind === "unique");
        const tFks = constraints.filter((c) => c.table === t.name && c.kind === "foreign_key");
        const sql = [
            `CREATE TABLE IF NOT EXISTS public.${t.name} (`,
            colSql + `,\n  PRIMARY KEY (${t.primaryKey.join(", ")})`,
            `);`,
            ...tFks.map((c) => `ALTER TABLE public.${t.name} ADD CONSTRAINT fk_${t.name}_${c.columns.join("_")} FOREIGN KEY (${c.columns.join(", ")}) ${c.expression};`),
            ...tChecks.map((c) => `ALTER TABLE public.${t.name} ADD CONSTRAINT ck_${t.name}_${c.columns.join("_")} CHECK (${c.expression});`),
            ...tUniques.map((c) => `ALTER TABLE public.${t.name} ADD CONSTRAINT uq_${t.name}_${c.columns.join("_")} UNIQUE (${c.columns.join(", ")});`),
            `GRANT SELECT, INSERT, UPDATE, DELETE ON public.${t.name} TO authenticated;`,
            `GRANT ALL ON public.${t.name} TO service_role;`,
            `ALTER TABLE public.${t.name} ENABLE ROW LEVEL SECURITY;`,
            ...indexes
                .filter((i) => i.table === t.name)
                .map((i) => `CREATE INDEX IF NOT EXISTS ${i.name} ON public.${t.name} (${i.columns.join(", ")});`),
            ...policies
                .filter((p) => p.table === t.name)
                .map((p) => `CREATE POLICY "${p.name}" ON public.${t.name} FOR ${p.command} TO ${p.role} USING (${p.using})${p.withCheck ? ` WITH CHECK (${p.withCheck})` : ""};`),
        ].join("\n");
        migrations.push({
            id: `create_${t.name}`,
            description: `Cria ${t.name} com isolamento multi-tenant, integridade e RLS.`,
            sql,
            why: t.why,
            evidence: t.evidence,
        });
    }
    ask("security", "Como garantir que nenhum tenant enxergue dados de outro?", `${policies.length} políticas RLS + coluna ${TENANT} obrigatória em ${tables.length} tabelas`, "Isolamento multi-tenant é pré-requisito para qualquer SaaS gerado.", runtime.permissions.slice(0, 3).flatMap((p) => p.evidence).slice(0, 4).concat(["multi_tenant: obrigatório"]));
    const signature = "schema:" +
        hash(JSON.stringify({
            t: tables.map((t) => [t.name, t.columns.map((c) => c.name)]),
            r: relationships.map((r) => [r.from, r.to, r.kind]),
            p: policies.map((p) => p.name),
            rt: runtime.signature,
            b: blueprint?.essentialModules?.length ?? 0,
            a: architecture ? 1 : 0,
        }));
    return {
        tables,
        columns,
        relationships,
        constraints,
        indexes,
        triggers,
        policies,
        migrations,
        reasoningHistory,
        multiTenant: true,
        tenantColumn: TENANT,
        source: "business_runtime_manifest",
        signature,
        generatedAt: new Date().toISOString(),
    };
}
// ─────────────────────────────────────────────────────────────────────────
// Auditoria bloqueante — DATABASE_SCHEMA_INVALID
// ─────────────────────────────────────────────────────────────────────────
export function auditDatabaseSchema(schema, runtime) {
    const errors = [];
    const warnings = [];
    const checks = {};
    if (!schema) {
        return { ok: true, errors, warnings, checks: { legacy: true } };
    }
    const runtimeKeys = new Set((runtime?.entities ?? []).map((e) => e.key));
    const tableNames = new Set(schema.tables.map((t) => t.name));
    // ❌ tabela sem origem no Business Runtime
    for (const t of schema.tables) {
        if (runtime && !runtimeKeys.has(t.sourceEntity))
            errors.push(`tabela_sem_origem_runtime: ${t.name}`);
        if (!schemaJustified(t))
            errors.push(`tabela_sem_justificativa: ${t.name}`);
        if (!t.purpose.trim())
            errors.push(`tabela_sem_proposito: ${t.name}`);
        // ❌ campo sem propósito
        for (const c of t.columns) {
            if (!schemaJustified(c))
                errors.push(`campo_sem_proposito: ${t.name}.${c.name}`);
        }
        // 7 — isolamento obrigatório
        if (!t.rlsEnabled)
            errors.push(`tabela_sem_rls: ${t.name}`);
        if (!t.columns.some((c) => c.name === schema.tenantColumn))
            errors.push(`tabela_sem_tenant: ${t.name}`);
        if (!schema.policies.some((p) => p.table === t.name))
            errors.push(`tabela_sem_policy: ${t.name}`);
    }
    checks.tables_traceable = !errors.some((e) => e.startsWith("tabela_sem_origem_runtime"));
    checks.columns_purposeful = !errors.some((e) => e.startsWith("campo_sem_proposito"));
    checks.tenant_isolated =
        !errors.some((e) => e.startsWith("tabela_sem_tenant") || e.startsWith("tabela_sem_rls"));
    checks.rls_complete = !errors.some((e) => e.startsWith("tabela_sem_policy"));
    // ❌ relacionamento quebrado
    for (const r of schema.relationships) {
        if (!tableNames.has(r.from) || !tableNames.has(r.to))
            errors.push(`relacionamento_quebrado: ${r.from}→${r.to}`);
        if (r.junction && !tableNames.has(r.junction))
            errors.push(`relacionamento_quebrado: junção ${r.junction}`);
        if (!schemaJustified(r))
            errors.push(`relacionamento_sem_justificativa: ${r.from}→${r.to}`);
    }
    for (const c of schema.constraints) {
        if (!tableNames.has(c.table))
            errors.push(`constraint_orfa: ${c.table}`);
        if (!schemaJustified(c))
            errors.push(`constraint_sem_justificativa: ${c.table}.${c.columns.join(",")}`);
    }
    for (const i of schema.indexes)
        if (!schemaJustified(i))
            errors.push(`indice_sem_justificativa: ${i.name}`);
    for (const tg of schema.triggers)
        if (!schemaJustified(tg))
            errors.push(`trigger_sem_justificativa: ${tg.name}`);
    for (const p of schema.policies)
        if (!schemaJustified(p))
            errors.push(`policy_sem_justificativa: ${p.name}`);
    checks.relationships_valid = !errors.some((e) => e.startsWith("relacionamento_"));
    // ❌ entidade obrigatória sem persistência
    if (runtime) {
        for (const e of runtime.entities) {
            if (!schema.tables.some((t) => t.sourceEntity === e.key && !t.derivedFrom)) {
                errors.push(`entidade_sem_persistencia: ${e.key}`);
            }
        }
        checks.entities_persisted = !errors.some((x) => x.startsWith("entidade_sem_persistencia"));
        // ❌ regra de negócio sem suporte no banco
        for (const rule of runtime.businessRules) {
            const supported = rule.affectedEntities.every((k) => schema.tables.some((t) => t.sourceEntity === k));
            if (!supported)
                errors.push(`regra_sem_suporte_no_banco: ${rule.rule.slice(0, 60)}`);
        }
        checks.rules_supported = !errors.some((x) => x.startsWith("regra_sem_suporte_no_banco"));
        // ❌ permissão sem política RLS
        for (const p of runtime.permissions) {
            const base = schemaSlug(p.entity);
            if (!tableNames.has(base))
                continue;
            if (!schema.policies.some((x) => x.table === base && x.businessRole === p.role)) {
                errors.push(`permissao_sem_policy: ${p.role}@${p.entity}`);
            }
        }
        checks.permissions_mapped = !errors.some((x) => x.startsWith("permissao_sem_policy"));
        // Estados persistidos
        for (const e of runtime.entities.filter((x) => x.lifecycle.length)) {
            const t = schema.tables.find((x) => x.sourceEntity === e.key && !x.derivedFrom);
            if (t && !t.columns.some((c) => c.name === "status"))
                errors.push(`estado_sem_persistencia: ${e.key}`);
            const check = schema.constraints.find((c) => c.kind === "check" && c.table === t?.name && c.columns.includes("status"));
            if (t && !check)
                warnings.push(`estado_sem_check: ${e.key}`);
        }
        checks.states_persisted = !errors.some((x) => x.startsWith("estado_sem_persistencia"));
    }
    if (!schema.reasoningHistory.length)
        errors.push("schema_sem_raciocinio");
    checks.reasoning_recorded = schema.reasoningHistory.length > 0;
    checks.migrations_ready = schema.migrations.length === schema.tables.length;
    if (!checks.migrations_ready)
        warnings.push("migracoes_incompletas");
    if (!schema.multiTenant)
        errors.push("schema_sem_multi_tenant");
    return { ok: errors.length === 0, errors, warnings, checks };
}
/** Nomes das tabelas geradas — consumido pelo Database Manifest e testes. */
export function schemaTableNames(schema) {
    return (schema?.tables ?? []).map((t) => t.name);
}
