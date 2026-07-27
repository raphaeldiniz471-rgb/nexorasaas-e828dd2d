---
name: Page Origin Authority
description: Toda página nasce só da cadeia oficial (MD → Product Reasoning → Business Runtime → Frontend Manifest → UI Composer → Renderer); sem fallback, regex ou template
type: constraint
---
Nenhum mecanismo pode criar páginas fora da cadeia oficial:
`Documento Mestre → Product Reasoning → Business Runtime → Frontend Manifest → UI Composer → Renderer`.

- `system-spec-local-engine.server.ts` NUNCA gera pages/routes/navigation (só entidades, módulos, regras, workflows, permissões, relações, metadados).
- `ui-composer.server.ts`: proibido criar página por inferência de string (regex/if/switch/includes). Origens válidas: `OFFICIAL_PAGE_ORIGINS` (master_document, product_reasoning, business_runtime, frontend_manifest, role_experience_manifest, r24_contract_layer). NichePack só contribui navegação para páginas já materializadas; CRUD por entidade foi removido.
- Toda página exige `meta.origin` + `meta.trace` + `meta.why` + `meta.evidence[]`. `auditPageOrigins()` roda antes do retorno do `composeUI` → `PAGE_ORIGIN_VALIDATION_FAILED`.
- Rota de navegação sem página oficial → `PRODUCT_PAGE_WITHOUT_ORIGIN`.
- `materialize-project.server.ts` não cria Home; sem landing → `LANDING_NOT_GENERATED`.
- Removidos definitivamente: `system-spec-completeness.server.ts`, `src/lib/__audit__/`.
- Testes usam `src/lib/__tests__/helpers/official-chain.ts` (`officialFrontendManifest`) para fornecer camada PRODUCT.
