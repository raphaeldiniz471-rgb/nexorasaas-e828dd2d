---
name: Dashboard Intelligence Brain
description: Cérebro de arquitetura de dashboards — 100% derivado das respostas do Discovery Wizard, sem templates fixos
type: feature
---
Cada dashboard = produto exclusivo derivado das respostas do Discovery Wizard. Nunca template fixo, layout genérico ou estrutura reutilizada.

Regras invioláveis:
- Menu lateral, KPIs, gráficos, tabelas, ações rápidas e atalhos são gerados dinamicamente APENAS a partir dos módulos/funcionalidades/perfis escolhidos no Wizard.
- Sem módulo no Wizard → sem menu, sem KPI, sem gráfico daquele módulo. Zero adição por iniciativa da IA.
- Cada perfil (Admin, Proprietário, Funcionário, Cliente) tem seu próprio dashboard conforme permissões declaradas.
- Arquiteturas variáveis (sidebar+topbar, sidebar dupla, split-view, command-center, kanban-first, analytics-first, feed operacional, mosaico) alternadas por seed determinística — nunca a mesma disposição entre projetos.
- Layout segue paleta/tipografia/estilo definidos no Wizard.
- Validação obrigatória: todas as funcionalidades escolhidas representadas; nenhum item de funcionalidade não-escolhida presente. Falhou → reconstruir.
- Análise de similaridade contra dashboards anteriores (mesmo nicho e globais); repetição excessiva → reorganizar até ficar distinto.
- Banco de Referências Visuais = inspiração compatível com nicho + estilo; nunca cópia.

Regra registrada como `dashboard_intelligence` em `SAAS_BRAIN_RULES` (`src/lib/saas-brain-directive.ts`), complementar a `dashboard_reference` (padrão de qualidade) e `user_answers_source_of_truth` (contrato do Wizard).
