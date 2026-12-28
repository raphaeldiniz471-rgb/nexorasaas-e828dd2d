---
name: Product Reasoning Engine + SaaS Blueprint Manifest
description: Camada estratégica obrigatória entre Documento Mestre e UI Composer; bloqueia componentes sem why/evidence
type: feature
---
Fluxo oficial: Documento Mestre → `runProductReasoning` (`src/lib/product-reasoning-engine.server.ts`) → `ProductBlueprintManifest` (`src/lib/product-blueprint.manifest.ts`) → UI Composer → FrontendManifest.

Blueprint: businessGoal, targetAudience, personas, userRoles, coreProblems, essentialModules, criticalFlows, uxPrinciples, forbiddenPatterns, reasoningHistory. Toda entrada carrega `decision` + `why` + `evidence[]` (referência ao MD).

`auditProductBlueprint()` é bloqueante no `saas-pipeline.server.ts` (agente `product_reasoning`, roda antes do `frontendAgent`); falha → `BLOCK_DELIVERY` com `PRODUCT_BLUEPRINT_INVALID`. Valida: módulo com usuário + dor real, fluxo com ator e ≥2 etapas, toda decisão com evidência, rastro de raciocínio.

`assertComponentAllowed` / `filterJustifiedBlocks` bloqueiam componentes sem why/evidence ou com módulo fora do blueprint. `buildProjectIntent` (ui-intent-composer) usa `spec.productBlueprint.essentialModules` como fonte; MD bruto só no modo legado.
