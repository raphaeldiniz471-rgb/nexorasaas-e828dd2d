---
name: SaaS Builder Brain Directive
description: Base de conhecimento funcional do cérebro criador de SaaS — planejamento antes da UI por nicho real
type: feature
---
Antes de gerar UI, o cérebro SaaS deve planejar: identidade (nome, público, problema, modelo), dashboard com KPIs reais do nicho, abas com propósito, funcionalidades derivadas do processo real do negócio, entidades multi-tenant, UX (onboarding/estados vazios), recursos premium.

Ordem canônica: Nicho → Processo real → Funcionalidades → Banco de dados → Interface → Experiência.

Proibido: dashboard vazio, abas sem função, componentes decorativos, sistema genérico igual para todos os nichos.

Blueprints por nicho (restaurante, clínica, barbearia, CRM, financeiro) em `src/lib/saas-brain-directive.ts` (SAAS_NICHE_BLUEPRINTS + SAAS_BRAIN_DIRECTIVE). Injetado no relatório `niche_knowledge` do `saas-pipeline.server.ts`.
