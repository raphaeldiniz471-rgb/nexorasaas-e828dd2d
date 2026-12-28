---
name: Nexora Autonomous Builder
description: Orquestrador único (Etapa 11) que coordena todos os cérebros; só entrega quando pipeline + Master Compliance (9 checks) aprovam
type: feature
---
Entrada oficial: `runNexoraAutonomousBuilder(prompt, initialSpec)` em `src/lib/nexora-orchestrator.server.ts`.

Fluxo canônico (nenhum cérebro isolado): interview → master_document → parser → architect → smart_module → business_rules → database → backend → frontend → ux → landing → copywriter → ai_orchestration → enterprise_quality → originality → master_compliance → auto_repair → reaudit → delivery.

Cada estágio emite `BrainMessage { input, decisions, artifacts, dependencies, alerts }` derivado do `SaasAgentReport` do pipeline.

Master Compliance final (bloqueante, 9 checks): modules_complete, database_ready, backend_ready, frontend_ready, ai_configured, security_ok, originality_ok, master_document_respected, production_ready. Só retorna `APPROVED` quando pipeline = APPROVED **e** todos os checks passam.
