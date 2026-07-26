---
name: SaaS Evolution Engine + Feedback Intelligence
description: Camada pós-publicação — coleta de feedback/uso real, SaaS Health Manifest, Evolution Agent e auditoria de evolução controlada
type: feature
---
Fluxo: Publicação → Feedback Intelligence → SaaS Health Manifest → Evolution Agent → auditoria → Simulation → Autonomous QA → nova versão.

- `src/lib/saas-health.manifest.ts`: tipos do Health Manifest (performance, stability, userSatisfaction, componentFeedback, errors, usageMetrics, conversionSignals, recommendations, evolutionHistory). Toda recomendação exige why + evidence + priority + responsibleAgent.
- `src/lib/feedback-intelligence-engine.server.ts`: `buildHealthManifest`, `runEvolutionAgent`, `auditEvolutionRecommendation`, `runEvolutionCycle`.
- Auditoria bloqueia: sem evidence/why, regra de negócio não validada no Business Runtime, alteração fora do Schema Manifest, remoção de funcionalidade crítica, QA reprovado.
- Tabelas: saas_component_feedback, saas_usage_signals, saas_health_snapshots, saas_evolution_recommendations (RLS por is_tenant_member).
- UI: `src/components/saas/ComponentFeedback.tsx` (like/dislike + motivos) e rota `/saude-saas`.
- Pipeline: agentes `feedback_intelligence` e `evolution_agent` após o Autonomous QA (não bloqueantes; registram baseline sem dados fictícios).
- Regra: zero dados fictícios — sem sinal, métricas nulas e `hasRealData=false`.
