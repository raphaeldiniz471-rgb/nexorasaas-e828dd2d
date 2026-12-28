---
name: Universal SaaS Auditor
description: Agente universal_saas_auditor + manifesto de auditoria extrema (personalização, anti-template, páginas, UX, negócio, banco, segurança, performance)
type: feature
---
- `src/lib/universal-saas-audit.manifest.ts`: tipos `AuditTest` (scenario, inputPrompt, expectedBehavior, actualBehavior, evidence, status, severity, responsibleAgent), `GeneratedProduct`, `AuditScore`, `UniversalSaasAuditManifest`, `jaccard`.
- `src/lib/universal-saas-auditor.server.ts`: agente `universal_saas_auditor`. 12 clientes simulados (11 nichos + 2 academias com necessidades opostas), roda o pipeline real (Product Reasoning → Business Runtime → Database Intelligence → landingPlan → Simulação → QA) e mede personalização, anti-template, estrutura de páginas, UX/marca, negócio, segurança e performance. `renderUniversalSaasQualityReport()` emite o UNIVERSAL SAAS QUALITY REPORT (notas 0-10 + veredito).
- Bloqueio: similaridade >60% entre clientes do mesmo nicho, assinatura estrutural repetida, bloco sem why/evidence, tabela sem RLS/policy, QA reprovado.
- `scripts/run-universal-audit.ts` executa a auditoria; testes em `src/lib/__tests__/universal-saas-auditor.test.ts`.
- Correção derivada da auditoria: `orderLandingBlocks()` em `ui-intent-composer.server.ts` — a ordem dos blocos da landing vem do contexto (dor, automações, perfis, métricas) e da ordem em que o cliente listou os módulos; nunca sequência fixa.
