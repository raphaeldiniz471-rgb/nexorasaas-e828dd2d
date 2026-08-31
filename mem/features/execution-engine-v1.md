---
name: Nexora Execution Engine V1
description: Camada de execução real dos aplicativos gerados — contrato único, migration runner, sandbox, runtime host, smoke test, repair loop e Quality Gate V2.
type: feature
---

Diretório: `src/lib/execution/`.

- `contract.ts` — ApplicationContract v1 é a fonte única (metadata, entities, relations, routes, screens, api, businessRules, migrations, tests, runtime). SQL, backend, frontend, testes e preview derivam dele. Relações `ref:tabela` viram FK real.
- `sql-generator.ts` — DDL real: FKs, índices, RLS, trigger `appointments_conflict_guard` (HORARIO_INDISPONIVEL garantido no banco).
- `migration-runner.server.ts` — executa via RPC `nexora_apply_application_migration` em schema isolado `app_<id>`; histórico em `application_migrations` (checksum, dedupe, rollback por DROP SCHEMA).
- `execution-sandbox.server.ts` — workspace isolado + install/typecheck/build/test reais. Sem `child_process` (Cloudflare Worker) o status é `UNSUPPORTED_ENVIRONMENT`, nunca SUCCESS.
- `runtime-host.server.ts` — processo + porta + health check HTTP real; smoke test distingue ROUTE_EXISTS de APPLICATION_IS_RUNNING.
- `test-runner.server.ts` — testes SQL executáveis (CRUD, RLS, conflito de agendamento).
- `repair-agent.server.ts` — classifica SPEC/CODEGEN/TYPE/BUILD/RUNTIME/DATABASE/API/TEST/CONFIG e aplica patches no projeto gerado (máx. 3 tentativas, sem auto-aprovação).
- `quality-gate-v2.server.ts` — STATIC_VALIDATION + EXECUTION_VALIDATION; APPROVED só com evidência real.
- `application-execution-engine.server.ts` — orquestrador; `deployment.state` só é DEPLOYED com runtime RUNNING + health PASS + smoke PASSED.

Tabelas: `application_executions`, `application_migrations`. Trace real por execução (`applicationTraceId`), fim do `dummy-trace-id`.
