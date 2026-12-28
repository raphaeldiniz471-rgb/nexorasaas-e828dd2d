---
name: SaaS Builder Brain Directive
description: Base de conhecimento funcional do cérebro criador de SaaS — planejamento antes da UI por nicho real
type: feature
---
Antes de gerar UI, o cérebro SaaS planeja: identidade → dashboard com KPIs reais do nicho → menu lateral completo → abas/subabas com propósito → funcionalidades derivadas do processo real → banco multi-tenant → fluxos ponta-a-ponta → papéis/permissões → IA aplicada → integrações do nicho → identidade visual específica → UX premium → recursos avançados.

Ordem canônica: Nicho → Processo real → Funcionalidades → Banco → Interface → Experiência.

Estrutura obrigatória em qualquer SaaS: dashboard, menu lateral, abas/subabas, KPIs, gráficos, calendários, tabelas, formulários, busca, filtros, timeline, histórico, upload, comentários, notificações, estados (vazio/loading/erro/sucesso), permissões, configurações, perfil, auditoria, logs, multiempresa/multiunidade quando fizer sentido, responsividade total.

Proibido: dashboard vazio/decorativo, abas sem função, mesma estrutura ou identidade visual reutilizada entre nichos diferentes, sistema genérico.

Blueprints por nicho em `src/lib/saas-brain-directive.ts` (SAAS_NICHE_BLUEPRINTS + SAAS_BRAIN_DIRECTIVE). Cobertura: restaurante, delivery, pizzaria, hamburgueria, cafeteria, mercado, padaria, açougue, distribuidora, hotel, pousada, imobiliária, construtora, advocacia, contabilidade, consultoria, agência marketing, RH, recrutamento, helpdesk, projetos, marketplace, e-commerce, marketplace cursos, escola, faculdade, EAD, igreja, ONG, condomínio, oficina, auto center, transportadora, logística, seguradora, corretora, franquia, clínica, CRM, ERP, financeiro, fintech, academia, odontologia, médico, pediatria, psicologia, nutrição, fisioterapia, veterinária, petshop, hospital, farmácia, laboratório, salão, barbearia, estética, spa. Injetado no relatório `niche_knowledge` do `saas-pipeline.server.ts`.
