---
name: Adversarial Architecture Validation + Regression Guard
description: Suíte adversarial (44 cenários), testes metamórficos, snapshots arquiteturais e guard permanente de regressão do Resolver/Contract.
type: feature
---

Camada de robustez arquitetural (não toca Design Directive, Section Layout Engine nem auditorias visuais).

- `src/lib/architecture-robustness.server.ts`: snapshot arquitetural, comparação (IDENTICAL / EXPECTED_CHANGE / REGRESSION), execução do pipeline (Composer → DB → Navegação → Render), soberania de template e eventos para o futuro Health Dashboard.
- `scripts/architecture-adversarial-validation.ts` (`bun run arch:adversarial`): 44 cenários adversariais (curtos, sinônimos, typos, intenção implícita, contraditórios, multi-objetivo, falsos positivos semânticos, prompts longos, ordem, uso informal de "site"/"página", nomes comerciais, estabilidade) + 4 metamórficos + soberania de contrato.
- `scripts/architecture-regression-guard.ts` (`bun run arch:guard`): executa Resolver + E2E + Adversarial. Rodar após mudar Resolver, ArchitectureContract, MasterDocument, PagePlanner, Composer, Templates, Navigation ou Publishing.
- Snapshots: `.nexora/architecture-snapshots.json`; métricas: `.nexora/architecture-robustness-events.json`.

Regras confirmadas: informação puramente visual (Apple/Stripe/dark/luxury) nunca altera experience_type, page_count, navegação ou primary_goal; templates de nicho nunca adicionam páginas fora do ArchitectureContract; nomes explícitos (inclusive com numerais, ex. "Studio 360") são preservados sem duplicar rótulo genérico.
