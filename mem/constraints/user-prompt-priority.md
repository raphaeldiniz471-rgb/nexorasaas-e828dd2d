---
name: User Prompt Priority
description: Regra permanente — o prompt do usuário é a maior prioridade na geração de projetos
type: constraint
---
Ordem de prioridade obrigatória em qualquer geração (SaaS, site, etc.):
1. Prompt do usuário (máxima).
2. Regras do cérebro especializado do nicho.
3. Boas práticas de UX/UI, arquitetura e engenharia.
4. Padrões internos da Nexora.

Antes de gerar, extrair do prompt: objetivo, nicho, público, funcionalidades obrigatórias/opcionais, estrutura de páginas, dashboard, menus/submenus, fluxos, permissões, integrações, estilo visual, paleta, tipografia, componentes, layout, referências, regras de negócio, diferenciais.

Interpretar linguagem natural → requisitos técnicos. Interpretar implícitos ("moderno", "parecido com Stripe", "focado em conversão", "simples"). Conflito nicho × usuário → usuário vence se viável. Nunca ignorar cores, módulos, páginas, menus ou integrações personalizadas só porque não constam no blueprint do nicho.

Proibido projeto genérico: deve parecer feito sob medida para o prompt.

Implementado como rule `user_prompt_priority` (primeira posição) em `src/lib/saas-brain-directive.ts` → injetada via `SAAS_BRAIN_DIRECTIVE` no `saas-pipeline.server.ts`.

**Why:** o usuário é o dono do produto — o cérebro assiste, nunca sobrescreve o pedido.
