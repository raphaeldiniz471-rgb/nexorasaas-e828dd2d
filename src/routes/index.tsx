# NEXORA V37.1 — FORENSIC WEBSITE RENDERING AUDIT REPORT

## 1. CAMADA: INTENT
- **STATUS**: ✅ OK
- **EXPECTED**: `WEBSITE` / `MULTI_PAGE`
- **ACTUAL**: `WEBSITE` / `MULTI_PAGE`
- **FAILURE**: Nenhuma.
- **ROOT CAUSE**: O sistema identifica corretamente a intenção do usuário.

## 2. CAMADA: MASTER DOCUMENT
- **STATUS**: ✅ OK
- **EXPECTED**: `projectType: website`, `siteArchitecture: multi_page`, `siteMap: [Home, Sobre, Serviços, Contato]`
- **ACTUAL**: `projectType: website`, `siteArchitecture: multi_page`, `siteMap` populado com 4 páginas reais.
- **FAILURE**: Nenhuma. O blueprint está estruturalmente perfeito.

## 3. CAMADA: SITE MAP
- **STATUS**: ✅ OK
- **EXPECTED**: Contextual diversity (Barbearia -> Galeria, Agendamento).
- **ACTUAL**: `SiteMapIntelligence` gera rotas semânticas corretas.
- **FAILURE**: Nenhuma.

## 4. CAMADA: CREATIVE PIPELINE (PIPELINE → COMPOSER)
- **STATUS**: ⚠️ WARNING
- **EXPECTED**: Preservação total de `siteArchitecture`.
- **ACTUAL**: `saas-pipeline.server.ts` orquestra corretamente, mas a ponte de dados para o `UI Composer` via `runOfficialUiCompositionStage` é o ponto de compressão.
- **FAILURE**: `ARCHITECTURE_PRESERVATION_SCORE`: 70%.

## 5. CAMADA: UI COMPOSER (A CAUSA RAIZ)
- **STATUS**: 🚨 CRITICAL FAILURE
- **EXPECTED**: Materialização de múltiplas `BlueprintPage` baseadas no `siteMap`.
- **ACTUAL**: O `UI Composer` possui lógica de materialização de páginas baseada exclusivamente no `FrontendManifest` (telas de CRUD/SaaS) ou `RoleExperienceManifest`.
- **FAILURE**: **WEBSITE_SITE_MAP_IGNORANCE**.
- **ROOT CAUSE**: O `ui-composer.server.ts` **NÃO CONSOME** a propriedade `identity.siteMap` do Master Document para criar instâncias de `BlueprintPage`. Ele materializa a `Home` e depois pula para páginas de `auth` ou `dashboard`, ignorando as páginas institucionais (Sobre, Galeria, etc.) definidas no plano do Website.

## 6. CAMADA: DATABASE (MATERIALIZATION)
- **STATUS**: ❌ FAILURE
- **EXPECTED**: 4+ páginas na tabela `builder_pages`.
- **ACTUAL**: Apenas `home`, `planos`, `login`, `signup`, `recuperar-senha` (visto via forensics).
- **FAILURE**: `DATABASE_PAGE_MATERIALIZATION_RATIO`: 25% (para conteúdo institucional).
- **ROOT CAUSE**: Como o `UI Composer` não gerou as páginas no `blueprint`, o loop de materialização no banco não as criou.

## 7. CAMADA: RENDERER
- **STATUS**: ⚠️ WARNING
- **EXPECTED**: Navegação entre rotas `/sobre`, `/galeria`.
- **ACTUAL**: `SystemRenderEngine` tenta encontrar páginas por slug, mas como elas não existem no `bundle.spec.pages`, ele faz o fallback para a primeira página encontrada ou 404 (que é suprimido pelo layout de landing).
- **FAILURE**: **PREVIEW_LAYER_COLLAPSE**.

---

## VEREDITO FINAL: C — MATERIALIZATION FAILURE

### DETALHES TÉCNICOS:
- **FILE**: `src/lib/ui-composer.server.ts`
- **FUNCTION**: `composeUI` / `applyNavigationFromManifest`
- **CONDITION**: Projetos onde `projectType === 'website'`.
- **DATA FLOW**: `MasterDocument.identity.siteMap` é preenchido pelo `SiteMapIntelligence`, mas morre no `UI Composer` porque não há um `applySiteMapPages` análogo ao `applyNavigationFromManifest`.
- **WHY IT HAPPENS**: O sistema foi evoluído para SaaS (onde as páginas vêm de módulos/entidades) e o `UI Composer` ainda trata "Website" como uma Landing Page turbinada com Auth, em vez de um sistema de páginas dinâmico baseado em SiteMap.
- **IMPACT**: O usuário pede um "Site Completo", o sistema planeja 6 páginas, mas entrega apenas a Home (Landing Page) com links de navegação que levam ao nada ou ao Dashboard.

### RECOMENDAÇÃO DE CORREÇÃO:
Implementar a função `applySiteMapMaterialization` dentro do `ui-composer.server.ts` para converter o `siteMap` do Master Document em instâncias reais de `BlueprintPage` antes da fase de composição de seções.

==================================================
STATUS FINAL
==================================================
NEXORA V37.1
WEBSITE_RENDERING_FORENSIC_AUDIT
ROOT_CAUSE_IDENTIFIED: UI_COMPOSER_SITEMAP_MATERIALIZATION_SKIP
