---
name: User Answers = Source of Truth (SaaS)
description: Respostas do Discovery Wizard são contrato oficial e obrigatório do SaaS
type: constraint
---
As respostas do Discovery Wizard são a ÚNICA fonte oficial da verdade para geração de SaaS.

Regras invioláveis:
- Nunca ignorar, alterar, substituir ou reinterpretar escolhas do usuário.
- Landing page só existe se marcada 'Sim'; se 'Não', nenhuma página pública é criada.
- Somente os dashboards escolhidos são gerados (ex.: só Admin → sem Cliente/Funcionário/Owner).
- Perfis, métodos de login (email/social/2FA/recuperação) e permissões implementados exatamente como configurados por perfil.
- Somente integrações selecionadas — proibido adicionar por iniciativa da IA.
- Módulos não pedidos ou proibidos não entram "porque seria interessante".
- Design/paleta/tipografia seguem estritamente o wizard.
- Conflito padrão × usuário → usuário vence. Complementos permitidos apenas se não alterarem requisitos.

Fluxo obrigatório:
1. Consolidar spec interna a partir do briefing antes de gerar.
2. Validar cada item durante a geração.
3. Auditoria final automática (funcionalidades, dashboards, perfis, permissões, integrações, auth, landing, design, banco). Divergência → auto-reparo antes de aprovar.

Regra implementada em `src/lib/saas-brain-directive.ts` como `user_answers_source_of_truth` (SAAS_BRAIN_RULES).

**Why:** o briefing é contrato Nexora↔cliente; nenhuma decisão da IA substitui decisão explícita do usuário.
