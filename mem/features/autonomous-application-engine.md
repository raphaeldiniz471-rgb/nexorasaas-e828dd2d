---
name: Autonomous Application Engine (Fase 9)
description: Pipeline APPLICATION independente (router, spec, UI/backend/DB policy, quality gate, build, delivery) separado de SaaS e Website
type: feature
---
Autoridade de roteamento: `resolveProjectType()` em `src/lib/project-type-router.server.ts`.
Prioridade: intent lock persistido → aplicativo/app/aplicação → SaaS → Website → fallback saas.
`requiresInterview()` = true apenas para SAAS. APPLICATION nunca abre SaasDiscoveryWizard.

Engine: `runApplicationPipeline()` em `src/lib/application-engine.server.ts`, com estágios persistidos
(intent_lock → application_spec → database → backend → auth → rls → business_logic → frontend →
system_spec/architecture (núcleo compartilhado) → functional_verification → quality_gate → build → delivery)
e `applicationTraceId` para observabilidade.

Módulos: application-spec.server.ts, application-database-policy.server.ts, application-ui-engine.server.ts,
application-backend-engine.server.ts, application-quality-gate.server.ts,
application-build-orchestrator.server.ts, application-deployment-pipeline.server.ts.

Regras: APPLICATION não recebe tenants/plans/subscriptions/billing/crm nem landing de marketing.
RLS padrão = `auth.uid() = user_id`; tenant_id só quando o prompt for explicitamente multi-tenant.
Checks de IA e de billing/marketing usam status NOT_APPLICABLE — nunca viram erro.
`dispatchProjectPipeline` roteia application → ApplicationEngine; saas/website seguem runSaasPipeline.
