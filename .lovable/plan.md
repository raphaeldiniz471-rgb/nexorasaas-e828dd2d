# Plan: Nexora AI Builder V3 — Programa de Estabilização Total

Este plano implementa a Fase 0 e Fase 1 do Programa de Estabilização V3, focando em congelar o estado atual, mapear a arquitetura e estabelecer as bases para o Root Cause Engine.

## User Review Required

> [!IMPORTANT]
> Este é um programa de estabilização estrutural. O AI Builder passará a operar sob um regime de "Zero Tolerance" para contaminação e inconsistência de contrato.

- **Mudança na Entrega**: Projetos que falharem em Quality Gates profundos (background) agora serão sinalizados para auto-correção imediata.
- **Isolamento**: O Intent Lock será reforçado para impedir qualquer "vazamento" de lógica SaaS em Applications.

## Proposed Changes

### FASE 0 & 1: Snapshot e Mapeamento
- Criar `src/lib/stability/snapshot-registry.server.ts` para registrar versões de componentes críticos.
- Criar `src/lib/stability/architecture-map.ts` documentando o fluxo real do usuário até a entrega.

### FASE 4, 5 & 6: Root Cause Engine & Intent Lock
- Implementar `src/lib/stability/root-cause-engine.server.ts` para rastrear a origem de entidades e páginas.
- Refatorar `src/lib/project-type-router.server.ts` para garantir que o `intent` seja imutável uma vez resolvido (Intent Lock).
- Introduzir `src/lib/stability/intent-purity-guard.server.ts` para validar a saída de cada agente contra o intent bloqueado.

### FASE 9 & 10: Contract-First & Entity Completeness
- Atualizar `src/lib/application-engine.server.ts` para validar que toda entidade materializada possui correspondência exata no `ApplicationSpec`.
- Hardening do `project-completeness-auditor.server.ts` para detectar `MISSING_API_LAYER` ou `ENTITY_WITHOUT_CRUD` na origem.

## Technical Details

- **Stability Registry**: Um novo singleton que armazena o hash de todos os "brains" ativos para detectar mudanças silenciosas na lógica de IA.
- **Trace Evolution**: O `CreationPerformanceTrace` será expandido para incluir `traceOrigin` de cada elemento do contrato (ex: `entity.users` -> `origin: ApplicationSpecAgent`).
- **Purity Gates**: Novos guards no `SaasPipeline` que lançam erros fatais se detectarem tokens de marketing em specs de `application`.

## Verification Plan

### Testes de Regressão Automatizados
- Executar `src/lib/__tests__/promotion-validation.ts` após cada mudança estrutural.
- Criar `src/lib/__tests__/stability-v3-baseline.test.ts` cobrindo os 37 cenários da matriz universal.

### Auditoria de Contaminação
- Testar deliberadamente a inserção de "pricing" em um To-Do List e validar se o `ContextScoreEngine` bloqueia se for estrutural, mas permite se for apenas o termo (ex: custo de tarefa).
