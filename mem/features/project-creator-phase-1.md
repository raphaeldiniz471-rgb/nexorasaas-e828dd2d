---
name: Project Creator Phase 1 (25 blocos)
description: Camada de inteligência do Criador de Projetos — cérebros, contexto, memória, requisitos, tarefas e impacto (Fase 1/3)
type: feature
---
Implementado em `src/lib/project-brains/*` + RPC em `src/lib/project-intelligence.functions.ts`.

- `context-engine.server.ts` (17): carrega apenas escopos relevantes (project/pages/components/requirements/tasks/memory/history/runtime/master_document).
- `project-brain.server.ts` (1,2,18): overview real, conhecimento consolidado e memória persistente.
- `requirements-brain.server.ts` (3,19): reusa `requirement-extraction.server`; persiste em `project_requirements`.
- `architecture-brain.server.ts` (4,5,22): mapa Frontend→Components→Services→APIs→Database→Integrations; plano técnico; impacto (reusa `impact-analysis.server`).
- `domain-brains.server.ts` (6–14, 23–25): design, ux, component (reuse-first), frontend, backend, database (nunca destrutivo), auth, api, integrations (CONNECT→CONFIGURE→TEST→MONITOR→RECONNECT).
- `task-system.server.ts` (20,21): estados planning→building→testing→completed (+blocked/failed), grafo com ordem database→backend→frontend→testing→deploy e detecção de ciclos.
- `agent-brain.server.ts` (15,16): agentes por camada e supervisor que valida dependências, conflitos e resultados.
- `registry.server.ts`: catálogo dos 25 blocos.

Tabelas: `project_memory`, `project_requirements`, `project_tasks`, `project_task_dependencies` (RLS por usuário).
Regra: nenhum dado sintético — o que não existe é reportado em `unavailable`.
