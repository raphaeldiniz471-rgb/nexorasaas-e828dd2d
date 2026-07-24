---
name: Database Single Source (Bloco 3)
description: DatabaseManifest é projeção exclusiva das ExecutableRule[]. Gate bloqueia entrega quando builtFrom != executable_rules ou trace faltando.
type: feature
---

**Regra permanente (Bloco 3 — Database Single Source):**

Fluxo oficial e imutável:
```
Master Document → BusinessManifest → Executable Rules
                                   → projectBusinessRulesFromExecutable()
                                   → Database Engine (buildDatabaseManifest)
```

- `spec.database.builtFrom` = `"executable_rules"` sempre que houver `spec.executableRules`. `"legacy"` só em projetos antigos sem executáveis.
- `spec.databaseSource` marca o modo no pipeline (`"executable_rules" | "legacy"`).
- Cada tabela de domínio carrega `trace` com `origin: "executable_rules"`, `sourceModule`, `executionId`, `sourceExecutableRule`, `sourceBusinessRule`, `justification`. Tabelas de integração/histórico/junção usam `origin` próprio.
- Assinaturas casam: `database.executionSignature === executableRules.signature === businessRules.__executionSignature`.
- Gate `DATABASE_SINGLE_SOURCE_GATE` (`src/lib/database-single-source-gate.server.ts`) roda no `saas-pipeline` logo após `database_engine` e no `living-project-engine` a cada regeneração. Findings bloqueantes: `DATABASE_USING_RAW_RULES`, `DATABASE_PROJECTION_SIGNATURE_MISMATCH`, `DATABASE_PROJECTION_DESYNC`, `DATABASE_TRACE_MISSING`.
- Compliance final `database_single_source` no `nexora-orchestrator` reprova a entrega se o gate falhar.

Arquivos oficiais:
- `src/lib/database-engine.server.ts` — única origem legítima do `DatabaseManifest`; injeta `DbTrace` e `builtFrom`.
- `src/lib/database-single-source-gate.server.ts` — audit + `assertDatabaseSingleSource`.
- `src/lib/executable-rule-projections.server.ts` — provê `__traceIndex` consumido pelo engine.

Violações bloqueadas: tabela criada a partir do `BusinessManifest` bruto, manifest sem `builtFrom=executable_rules`, tabela de domínio sem `trace.executionId`, projeção com assinatura divergente das ExecutableRules.
