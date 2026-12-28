---
name: SaaS Originality Rule
description: Regra permanente — cada SaaS gerado deve ser único, mesmo dentro do mesmo nicho
type: constraint
---
Proibido reutilizar entre dois projetos do mesmo nicho: estrutura do dashboard, hierarquia de menus, abas/subabas, KPIs exibidos, tipos e disposição de gráficos, cards, widgets, componentes, navegação, layout, paleta, tipografia, ícones, espaçamentos, bordas, raios, sombras, estilos de forms/tabelas/calendários, microinterações, animações, organização das informações.

Funcionalidades essenciais do nicho permanecem — só a apresentação é reinventada. Combinar referências dos melhores SaaS do mercado; nunca template repetido. Usar semente por projeto (mulberry32) para divergência determinística.

Implementado como rule `originality` em `src/lib/saas-brain-directive.ts` (SAAS_BRAIN_RULES). Injetado no `niche_knowledge` do `saas-pipeline.server.ts`.

**Why:** cada cliente deve sentir que o SaaS foi criado exclusivamente para ele — dois projetos idênticos por nicho violam a proposta da Nexora.
