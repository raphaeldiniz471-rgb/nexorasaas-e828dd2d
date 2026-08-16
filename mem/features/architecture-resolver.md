---
name: Intelligent Project & Site Architecture Resolver
description: Resolver semântico que decide nome do projeto, LANDING_PAGE vs SITE_MULTIPAGE, páginas e navegação antes da composição.
type: feature
---

Módulo: `src/lib/architecture-resolver.server.ts`.

Fluxo: PROMPT → analyzeIntent → resolveProjectIdentity → resolveExperienceType → planPageArchitecture → auditArchitecturePlan → architectureComposerContext → Design Directive / Section Layout Engine / Composer.

Regras:
- Autoridade: USER REQUIREMENTS > NICHE TEMPLATE > NEXORA INTELLIGENCE > DEFAULTS.
- A palavra "site" sozinha NÃO significa multipágina; decisão por pontuação semântica (landing vs multipage) e escopo de conteúdo.
- Nome do projeto nunca genérico ("Novo site"/"Novo projeto"): nome explícito da marca ou nome profissional gerado pelo nicho.
- Landing = 1 página com âncoras; Multipágina = rotas reais, Home obrigatória, conversão obrigatória.
- Checks: PROJECT_IDENTITY, ARCHITECTURE, PAGE_STRUCTURE, NAVIGATION_PLAN, ROUTE_PLAN, COMPOSER_COMPATIBILITY, ARCHITECTURE_RENDER_MATCH — com auto-remediação.

Persistência: `ai_builder_projects.experience_type`, `primary_goal`, `conversion_goal`, `architecture_version`, `architecture_plan`.
Integração: `master-document.server.ts` (identity.architecturePlan + páginas prevalecem sobre template de nicho) e `chatBuilder` (resolve na criação).
Testes: `scripts/architecture-resolver-tests.ts` (8/8).
