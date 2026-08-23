---
name: Project Creator Fase 2 (blocos 26-50)
description: Testes, debug/auto-fix, segurança, qualidade, auditorias, versões, ambientes, deploy e domínios do Criador de Projetos.
type: feature
---
Blocos 26-50 em `src/lib/project-brains/`, expostos por `src/lib/project-intelligence-phase2.functions.ts`.

- 26-27 testing-brain (project_test_runs + regressão vs baseline)
- 28-29 debug-brain (reprodução → causa raiz → auto-fix com pipeline TESTS→REGRESSION→SECURITY→QUALITY)
- 30-31 security-brain (gate bloqueante)
- 32-33 quality-brain (12 dimensões, persistido em project_quality_reports; dimensão sem evidência real = `measured:false`, nunca nota inventada)
- 34-37 audit-brains (responsivo, performance, SEO, a11y sobre o HTML real de ai_builder_versions)
- 38-40 version-brain (histórico, diff, rollback)
- 41-45 deployment-brain (development/preview/production reais, plano de deploy com quality gate, verificação HTTP pós-deploy)
- 46-50 domain-brain (refatora `custom_domains` existente — nenhum domínio perdido; DNS real via DoH, A 185.158.133.1, TXT `_nexora`, subdomínio `*.mynexora.org`, eventos em project_domain_events)

Regra: nada de status/score fictício — ausência de dado real é reportada em `unavailable`/`measured:false`.
