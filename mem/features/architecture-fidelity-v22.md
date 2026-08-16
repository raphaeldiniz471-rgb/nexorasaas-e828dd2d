---
name: Architecture Fidelity + Home Diversification V2.2
description: Consumo real de requirements, conflict registry, proibições executáveis e Home por websiteType
type: feature
---
Cadeia V2.2: requirements[] → prohibitions/scoping → architecture → pageBlueprints → composer → validation.

- `src/lib/requirement-consumption.server.ts`: `extractComponentProhibitions` (hero/cta/pricing/blog/testimonials/form/gallery/newsletter/faq/team), `extractExclusiveScopes` ("CTA somente na página Contato"), `scopeRequirements` (global × por página), `isComponentProhibited(component, runtime, page)`, `advanceRequirementStatus`.
- `src/lib/home-composition-strategy.server.ts`: estratégia arquitetural (não template) por websiteType + `chooseOpening` (editorial-intro, split-intro, product-showcase, visual-statement, navigation-led, immersive-opening, content-first, contextual-intro) + `detectGenericHomePattern` (hero>features>cta).
- `ui-intent-composer.server.ts`: `websiteHomePlan` orientado por websiteType/requirements/arquitetura; `composePageByBlueprint` respeita proibições; `validateHomeComposition` detecta `generic_home_pattern`. `landingPlan()` permanece apenas para websiteType=landing.
- `requirement-extraction.server.ts`: páginas explícitas = USER_EXPLICIT_PAGE (critical) e nunca substituídas por nicho; `architectureConflicts[]` no contrato (page_conflict/count_conflict, status resolved_user_priority | suggestion_only); páginas explicitamente proibidas nunca entram.
- Regra: "sem hero tradicional" ≠ "sem primeira seção" — troca-se a abertura, não se remove.
- Scores V2.2: Requirement/Page/Architecture/Component/Negative = 100, MD = 100, End-to-End = 100, Landing Bias = 0, Home Bias = 0. Renderer final permanece NOT_VERIFIABLE.
- Shadow `.js` em src/lib: legacy inactive (vite.config.ts prioriza `.ts`) — não apagar nesta etapa.
