---
name: Dashboard Reference Standard
description: Padrão oficial permanente de qualidade para dashboards Nexora — organização, hierarquia, UX e componentes obrigatórios inspirados nas referências integradas.
type: feature
---
Base permanente de conhecimento do cérebro criador de dashboards. Referências integradas (imagens): CRM, Fitness, Financeiro, Veterinária, Geral — em `src/assets/dashboard-references/*.asset.json`. Servem como padrão arquitetônico e teto de qualidade; **proibido copiar layout, cores, textos ou estrutura literalmente**.

Regra permanente registrada em `SAAS_BRAIN_RULES` (id `dashboard_reference`) em `src/lib/saas-brain-directive.ts`, injetada em todo prompt do saas-pipeline.

Arquitetura obrigatória: sidebar modular (logo + módulos + plano + perfil) · cabeçalho limpo (saudação + busca global + ações rápidas + notificações + date range) · faixa de 4-6 KPIs no topo (ícone gradiente + valor + delta + sparkline) · área central com gráficos (linha/área tendência + donut distribuição + barras comparativo) + painel lateral (próximas ações/atividades/alertas) · seção inferior com tabelas + top-N + metas com barras de progresso.

Duas experiências obrigatórias em todo SaaS:
- **Proprietário** → visão global, KPIs, usuários, permissões, auditoria, integrações, monitoramento.
- **Usuário final** → apenas o que lhe pertence (Academia → meus treinos/evolução/frequência/pagamentos; Vet → meus pets/consultas/vacinas; Odonto → tratamentos/agendamentos; CRM → minhas oportunidades/tarefas/metas).

Desktop ≠ Mobile: mobile é redesenhado (sidebar → drawer, cards empilhados, tabelas em lista, FAB/bottom-nav, uma mão). Proibido apenas reduzir o desktop.

Dados: proibido inventar dados fictícios. Usar dados reais ou seed determinístico (`entity-seed-generator`). Empty state profissional (ícone + título + descrição + CTA) mantém padrão premium.

Validação automática antes de entregar (11 critérios): organização, hierarquia, alinhamento, responsividade, acessibilidade, coerência com o nicho, funcionalidades obrigatórias, consistência desktop↔mobile, ausência de componentes genéricos, ausência de dados fictícios, qualidade equivalente às referências. Falhou qualquer um → reconstruir automaticamente.

Qualidade-alvo: Stripe, Linear, Notion, HubSpot, Salesforce, ClickUp, Monday, Asana, Shopify, Vercel, Framer — sempre com identidade exclusiva por nicho.
