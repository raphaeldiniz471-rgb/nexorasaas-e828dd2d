---
name: Completeness Semantic Integrity
description: auditCompleteness é semântico — CRUD/auth/dashboard só quando o tipo de produto e a semântica da entidade exigem
type: feature
---
`src/lib/entity-semantics.ts` classifica cada entidade (BUSINESS/SYSTEM/AUTH/AUDIT/ANALYTICS/CONFIG/RELATION/FILE/INTERNAL_RUNTIME/READ_ONLY)
por declaração explícita > capacidades > papel estrutural > nome. Operações CRUD são granulares (create/read/update/delete).

`auditProjectCompleteness(spec, { intent })`:
- ENTITY_WITHOUT_CRUD só para entidade de negócio exposta e mutável (`requiresCrudScreen`). Nunca para sessions/audit_logs/metrics/relação/somente-leitura.
- WEBSITE: sem exigência de CRUD, auth ou dashboard.
- Auth Strategy Matrix: login sempre que auth exigida; signup/recovery só quando declarados na estratégia (`spec.authentication`).
- Charts: exigem dataSource/query/aggregation/metric ou entidade válida — banco vazio não é erro.
- KPIs: cada item precisa de label + métrica/fonte.
- Consolidação agrupa ROOT_CAUSE (MISSING_ENTITIES, BLUEPRINT_MANIFEST_MISMATCH, EMPTY_PAGE, BROKEN_ROUTE) e conta derivados (`rootCauses`, `derivedCount`).

Regressão obrigatória: `src/lib/__tests__/completeness-semantic-integrity.test.ts` (COMPLETENESS_SEMANTIC_INTEGRITY).
Nenhum Quality Gate foi desativado; segurança/RLS permanecem obrigatórias.
