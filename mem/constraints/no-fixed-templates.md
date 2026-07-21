---
name: Fim dos Templates Fixos (Etapa 3)
description: Toda arquitetura de projeto nasce do Documento Mestre; templates só como inspiração
type: constraint
---
Nexora deixou de ser gerador por templates e passou a ser gerador por especificação. O Documento Mestre (MD) define integralmente: módulos, perfis, permissões, KPIs, widgets, menus, dashboards, entidades, rotas, integrações, landing e branding.

Proibido:
- Dashboards, Landing, Banco, Menus ou KPIs com estrutura fixa.
- Fallbacks tipo `["Cadastros","Operação","Relatórios"]` ou `["Usuario","Cliente","Registro"]`.
- `EXPECTED_TABS`, `DEFAULT_DASHBOARD`, `LANDING_SECTIONS`, `MENU_ITEMS` literais.
- Reutilizar Copy entre projetos.
- Decidir estrutura via parseBriefing/regex no prompt bruto.

Fluxo oficial: MD → `buildArchitectureFromMaster` (src/lib/project-architect-brain.server.ts) → cérebros consomem `ProjectArchitecture`. Auditoria de originalidade (`runOriginalityAudit`) compara com projetos do mesmo nicho; similaridade alta força rebuild. Auditoria final: `src/lib/dynamic-architecture-audit.ts` (8 perguntas).

Templates antigos (`saas-niche-blueprints`, `niche-library`) tornam-se BIBLIOTECA DE INSPIRAÇÃO — nunca fonte primária.

**Why:** dois SaaS de mesmo nicho com brandings/públicos/objetivos diferentes têm que ser projetos diferentes; template repetido viola a proposta Nexora.
