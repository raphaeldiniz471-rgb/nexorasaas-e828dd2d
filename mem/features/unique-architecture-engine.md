---
name: Nexora Unique Architecture Engine
description: Architecture Director como autoridade única de arquitetura; fim das tabelas de nicho, contrato dinâmico e auditoria de diversidade estrutural.
type: feature
---
Módulo: `src/lib/architecture-director/` (`index.ts`, `types.ts`, `diversity-auditor.ts`).

Cadeia oficial:
`prompt → visual-intent (semântica canônica) → creative strategy → Architecture Director → contrato dinâmico → composição → auditoria`.

Regras permanentes:
- Nenhuma arquitetura é escolhida por lookup table quando existe intenção suficiente.
- Nenhum módulo downstream reinterpreta o prompt bruto: só o Director lê o prompt.
- Nenhum fallback genérico substitui arquitetura válida por ser incomum.
- Diversidade é semântica; **aleatoriedade é proibida**. Toda seção carrega `reason` + `sourceSignals`.
- `LANDING_PAGE` vs `SITE_MULTIPAGE` nunca muda em silêncio: enumeração explícita de páginas vence o rótulo "landing page"; escopo semântico decide quando não há pedido explícito.

De-autorizados (mantidos só para legado): `NICHE_TEMPLATES` (site-map-intelligence), `STRATEGIES` (home-composition-strategy), `baseArchitectureFor` (architecture-resolver), `CONTENT_FLOW` / `WEBSITE_MANDATORY_KINDS` / `MIN_BY_PAGETYPE` (website-structural-contract — só quando não há blueprint dinâmico).

Integração: `master-document.server.ts` monta `siteArchitectureContract` a partir das páginas do Director (+ `architectureDirector` com sinais, métricas, validação e traceabilidade); `ui-intent-composer.websiteHomePlan` obedece `pageBlueprints.home.sections`; `architecture-robustness.server.ts` e o E2E validam contra o contrato governado pelo Director.

Testes: `scripts/architecture-director-tests.ts` (32/32, similaridade média ~0.28, máx 0.55) e `scripts/architecture-regression-guard.ts` (3/3 suítes PASS).
