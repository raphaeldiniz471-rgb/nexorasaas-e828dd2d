---
name: SaaS Discovery Wizard Required
description: Todo SaaS passa OBRIGATORIAMENTE pelo Discovery Wizard visual antes da geração
type: constraint
---
Nenhum SaaS pode ser gerado pela Nexora sem passar pelo Discovery Wizard oficial de 12 etapas + resumo:

1. Identidade (nome, slogan, descrição, problema, objetivo, público, países, idiomas, modelo de negócio, IA identidade)
2. Tipo do sistema
3. Funcionalidades (módulos + custom)
4. Tipos de usuários + matriz de permissões
5. Dashboards + KPIs por dashboard
6. Áreas de login + recursos (2FA, recuperação, social)
7. Landing page (Sim/Não) + páginas + elementos
8. Design (estilo, paleta, tipografia, extras)
9. Automações
10. Banco de dados (RLS, policies, triggers, auditoria)
11. IA embarcada
12. Integrações

Wizard visual: cards, chips, toggles, radio, checkbox, seletor de paleta, autosave em localStorage, barra de progresso, voltar/avançar, resumo final antes de confirmar. Campos livres apenas para nome, slogan custom, descrição, problema, objetivo, público e funcionalidades exclusivas.

Componente: `src/components/ai-builder/saas-discovery-wizard.tsx` (`SaasDiscoveryWizard`).
Serializer: `buildDiscoveryBriefing()` concatena bloco `===== BRIEFING NEXORA` ao prompt.
Trigger condicional: a entrevista é exigida SOMENTE quando o prompt não responde tudo. `analyzeSaasPromptCompleteness()` (`src/lib/saas-prompt-completeness.ts`) verifica tipo de sistema, módulos (≥3), perfis (≥2), acessos (dashboards/logins), modelo de negócio e decisão de landing (+ prompt ≥180 chars). Prompt completo → Documento Mestre derivado do prompt e geração imediata (UI em `ai-builder.tsx` e fallback em `master-document.server.ts`). Prompt incompleto → `SaasDiscoveryWizard` obrigatório.
Regra do cérebro: `discovery_first` em `SAAS_BRAIN_RULES` (`src/lib/saas-brain-directive.ts`) — respostas do wizard prevalecem sobre blueprints de nicho e padrões internos.

**Why:** eliminar suposições, impedir SaaS genéricos e transformar a Nexora em arquiteto de negócios antes de arquiteto de código.
