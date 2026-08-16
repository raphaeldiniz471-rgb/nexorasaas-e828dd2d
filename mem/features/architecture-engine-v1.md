---
name: Master Document + Architecture Engine V1
description: Requirement Extraction Layer, websiteType, pageBlueprints e fim do landingPlan universal
type: feature
---
Cadeia oficial: USER → REQUIREMENTS → MASTER DOCUMENT → SITE ARCHITECTURE → PAGE BLUEPRINTS → COMPONENTS → RENDERER.

- `src/lib/requirement-extraction.server.ts`: `extractRequirements` (polaridade por sentença, nunca `prompt.includes` isolado), `buildSiteArchitecture` (websiteType + pageBlueprints), `auditRequirementCoverage` (status pending/planned/implemented/validated/conflict/unsupported), `normalizeLegacyArchitecture` (compat legado).
- `master-document.server.ts`: grava `identity.websiteType`, `identity.goalOriginal`/`goalInterpreted`, `requirements[]`, `siteArchitectureContract`; siteMap derivado do contrato. `meta.sourcePrompt` continua íntegro.
- `ui-intent-composer.server.ts`: `composeSiteArchitecture()` roteia por websiteType/página; `landingPlan()` só compõe quando `websiteType === "landing"`. CTA condicional por tipo de página (CTA_PAGES).
- Autoridade: USER REQUIREMENTS > NICHE > DESIGN INTELLIGENCE > DEFAULTS. Negativa explícita vence sempre.
- Testes: `src/lib/architecture-engine-tests.ts` (A–F + fidelidade). Scores: fidelity 100, bias 10, MD quality 100.
