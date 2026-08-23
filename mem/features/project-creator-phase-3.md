---
name: Project Creator Phase 3
description: Blocos 51-75 do Criador de Projetos (monitoramento, conhecimento, ecossistema, colaboração, economia, API externa) e integração final do Main Brain.
type: feature
---
Fase 3/3 do Criador de Projetos Nexora — completa os 75 blocos.

- Monitoring (51-54): `project-brains/monitoring-brain.server.ts` — monitoramento real, health score A-F, alertas deduplicados por fingerprint, auto-healing não-destrutivo.
- Knowledge (55-60): `knowledge-brain.server.ts` — documentação viva, decision log, code intelligence, busca, schema flow, dependências.
- Ecosystem (61-63, 69): `ecosystem-brain.server.ts` — export, webhooks HMAC, automações trigger→condição→ação, integrações.
- Collaboration (64-68): `collaboration-brain.server.ts` — comentários/menções, times, matriz de permissões, audit logs, timeline.
- Economics (70-74): `economics-brain.server.ts` — custo medido, créditos (reusa `nexora_credits`), billing, proteção contra abuso, analytics.
- External AI / MCP / Public API (75): `external-api-brain.server.ts` — catálogo de capabilities, manifest MCP, autorização fail-closed com chave, escopo, rate limit e auditoria. Capabilities de saída desligadas por padrão.
- Integração final: `main-brain.server.ts` → ciclo PROJECT → REQUIREMENTS → ARCHITECTURE → TASKS → AGENTS → SPECIALIZED → EXECUTION → TESTING → REGRESSION → SECURITY → QUALITY → DEPLOY → MONITORING → HEALTH → FEEDBACK.
- RPCs: `src/lib/project-intelligence-phase3.functions.ts`. Registro: `project-brains/registry.server.ts` (`PROJECT_BRAIN_PHASE = NEXORA_PROJECT_CREATOR_PHASE_3_COMPLETE`, 75/75 blocos).

Regra: nenhuma etapa é simulada; falhas nunca viram sucesso; dimensões sem evidência aparecem em `unmeasured`.
