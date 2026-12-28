---
name: Database Intelligence Engine 2.0 + Schema Reasoning Layer
description: Camada que transforma o Business Runtime Manifest em arquitetura de dados real (Schema Manifest) com relacionamentos, constraints, índices, RLS multi-tenant e migrações Supabase.
type: feature
---
Fluxo: Documento Mestre → Product Reasoning → Business Runtime → **Database Intelligence (agente `database_intelligence`, bloqueante)** → Database Engine (Etapa 6) → Backend → Frontend Manifest → UI Composer → QA.

Arquivos:
- `src/lib/schema.manifest.ts` — `SchemaManifest` (`tables, columns, relationships, constraints, indexes, triggers, policies, migrations, reasoningHistory, multiTenant, tenantColumn, signature`), `schemaSlug`, `schemaJustified`.
- `src/lib/database-intelligence-engine.server.ts` — `buildSchemaManifest(runtime, blueprint?, architecture?)`, `auditDatabaseSchema(schema, runtime?)`, `schemaTableNames`.

Schema Reasoning Layer: antes de criar tabela o motor registra em `reasoningHistory` a pergunta ("qual estrutura suporta esse comportamento?"), a decisão, o `why` e as `evidence`. Nenhuma tabela/coluna/constraint/índice/trigger/policy sem justificativa.

Derivações:
- 1 tabela por entidade do Runtime + infra (`id, tenant_id, organization_id, owner_id, created_at, updated_at`).
- `lifecycle` → coluna `status` + CHECK do domínio de estados + índice `(tenant_id, status)`.
- campo `reference` → FK ON DELETE CASCADE + índice + relacionamento 1:N.
- relacionamento N:N → tabela `<base>_items` (quantity/unit_price, UNIQUE do par, CHECK quantity > 0).
- entidade com campo `money` → tabela `<base>_payments` (amount, status pending/paid/cancelled, paid_at).
- permissões do Runtime → policies RLS: escopo `tenant` usa `is_tenant_member(tenant_id, auth.uid())`; escopo `own` exige `owner_id = auth.uid()`.
- migrações por tabela com GRANT authenticated/service_role + ENABLE RLS + índices + policies.

`auditDatabaseSchema` bloqueia o pipeline com `DATABASE_SCHEMA_INVALID`: tabela sem origem no Runtime, campo sem propósito, relacionamento quebrado, regra de negócio sem suporte, permissão sem policy, entidade obrigatória sem persistência, tabela sem RLS/tenant, schema sem raciocínio. Sem Runtime → modo legado (schema `null`, auditoria ok).

Testes: `src/lib/__tests__/database-intelligence-engine.test.ts` (17).
