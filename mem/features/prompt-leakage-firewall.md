---
name: Prompt Leakage Firewall (global)
description: Camada universal que impede prompts, instruções SYSTEM/BUILDER e metaconteúdo de virarem conteúdo visível em qualquer site gerado
type: feature
---
Módulo: `src/lib/prompt-leakage-firewall/` (`types.ts`, `lexicon.ts`, `detector.ts`, `corpus.ts`, `firewall.ts`, `renderer-guard.ts`, `metrics.ts`).

Fluxo: AI OUTPUT → parser → schema → proveniência → **PromptLeakageFirewall** → validador semântico → sanitizer → persistência → renderer.

Regras:
- Separação estrutural: SYSTEM e BUILDER nunca atravessam para CONTENT/RENDER DATA.
- Proveniência: `user_content | generated_content | derived_content | system_instruction | builder_instruction`; os dois últimos = NEVER_RENDER.
- Detecção semântica (não blacklist): imperativo de geração + metalinguagem, auto-referência (IA/builder/prompt), referência ao processo, linguagem de requisito e similaridade (bag-of-words + bigramas ≥0.72) com o corpus interno → pega paráfrase, tradução e recomposição.
- Imperativo dirigido ao visitante ("Agende", "Compre", "Reserve") é copy legítima e nunca bloqueia.
- Regeneração LOCAL: só o fragmento contaminado é regenerado/removido; nunca o site inteiro.
- Gate antes do Supabase: `runPromptLeakageFirewall` (HTML, em `ai-builder.functions.ts`) e `sanitizeContentTree` (page_components em `materialize-project.server.ts` e `edit-orchestrator-brain.server.ts`).
- Renderer (`system-render-engine.tsx`) aplica `guardRenderData` como segunda linha de defesa; novos componentes herdam a proteção porque a varredura é da árvore inteira.
- Observabilidade interna (`metrics.ts`): gerações, fragmentos, vazamentos, bloqueios, regenerações, falsos positivos, tempo — nunca exibida ao cliente.
- O firewall protege conteúdo; NÃO limita criatividade estrutural (seções/layout/jornadas seguem livres).

Testes: `src/lib/prompt-leakage-firewall/__tests__/prompt-leakage.test.ts` (50) — 17 nichos, ataques por paráfrase/tradução/JSON e regressão barbearia "Por que escolher a Forte".
