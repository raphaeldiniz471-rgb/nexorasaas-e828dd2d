---
name: Nexora Generative Engine V1
description: Novo motor de criação de sites em 10 etapas (briefing → estratégia → copy → arquitetura → design system → composição → build → QA → auto-reparo → memória criativa), rodando em paralelo ao motor atual.
type: feature
---
Módulo: `src/lib/nexora-engine/`.

Cadeia: UNDERSTAND (`briefing.ts`) → STRATEGIZE (`strategy.ts`) → COPY (`copy-brief.ts`) → ARCHITECT (`architecture.ts`) → ART DIRECT (`design-system.ts`) → DIVERSITY (`diversity.ts`) → ASSETS (`assets.ts`) → COMPOSE (`composition.ts`) → COMPLETENESS (`completeness.ts`) → BUILD/RENDER (`builder.ts`) → AUDIT (`visual-qa.ts`) → REPAIR (`repair.ts`) → SCORE (`score.ts`) → DIRECTIVE (`directive.ts`) → MEMORY (`memory.server.ts`). Orquestrador: `orchestrator.server.ts`.

Regras:
- Arquitetura nasce DEPOIS da estratégia e da copy; cada seção tem purpose, reason, content_requirements, conversion_role e visual_role.
- Design system é gerado por projeto (paleta HSL, tipografia, grid, ritmo, densidade, botões, cards, imagens, motion) e vira CSS via `designSystemCss`.
- Zero `Math.random()` no caminho criativo: tudo determinístico por seed (`seed.ts`).
- Anti-repetição em 3 níveis (dentro da seção, dentro da página, entre projetos) com fingerprint Jaccard, limite 0.72 e até 3 recomposições.
- Nunca inventar depoimento, preço, endereço, horário, equipe, número ou certificação: `factsMissing` bloqueia a invenção; seção sem conteúdo real é removida (Zero Buracos).
- Separação inteligência × renderização: a LLM recebe `directive` com decisões prontas; o HTML determinístico do motor é o fallback quando a IA falha ou o Quality Gate reprova.
- Integração em `ai-builder.functions.ts`: diretiva anexada ao `strictUserPrompt` e `engineRun.html` como fallback (motor antigo intacto).
- Memória criativa: tabela `public.nexora_engine_runs` (service_role apenas) guarda briefing, estratégia, copy, arquitetura, tokens, composição, QA, score, reparos e etapas.
- Score composto em 9 dimensões (`score.ts`).

Testes: `src/lib/nexora-engine/__tests__/engine.test.ts` (9/9).
