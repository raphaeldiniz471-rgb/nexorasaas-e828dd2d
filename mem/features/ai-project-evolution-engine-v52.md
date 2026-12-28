---
name: AI Project Evolution Engine V52
description: Edição universal por linguagem natural — viewport, objetivos de alto nível, SEO, tipografia, histórico e cérebro universal.
type: feature
---

Evolução (não substituição) do Edit Engine V50/V51. Não existe "comando não suportado".

Camadas, nesta ordem, em `src/lib/site-chat-edit.functions.ts`:
1. **Histórico** — "desfaz", "desfaz as últimas 3", "volta como estava", "refaz" restauram criando NOVA versão (nada se perde).
2. **Semântico determinístico** (`nexora-edit/intent-parser.server.ts`).
3. **Determinístico legado** (`planDeterministic`).
4. **Cérebro universal** (`nexora-edit/universal-brain.server.ts`) — recebe `structureDigest(map)` (só elementos reais), devolve operações do Change Engine ou UMA pergunta com opções reais. Nunca inventa dados.
5. Planner IA legado.

Novidades:
- `nexora-edit/viewport.ts` — `detectViewport`/`scopeCss`: pedido de celular vira `@media (max-width:640px)`; desktop nunca é alterado por engano. O escopo é injetado em TODAS as operações da cláusula (`meta.viewport`).
- `nexora-edit/high-level.server.ts` — `premium | modern | conversion | mobile_fix | performance | cleanup` viram CSS determinístico (`APPLY_GOAL`) + lazy loading.
- Novas ops: `SET_TYPOGRAPHY, SET_RADIUS, SET_SHADOW, SET_WIDTH, SET_HEIGHT, SHOW_ELEMENT, SET_GRADIENT, REPLACE_COLOR_ALL, REPLACE_TEXT_ALL, SET_SEO, SET_STYLE, APPLY_GOAL`.
- Links naturais: WhatsApp (`wa.me`), `tel:`, `mailto:`.
- Desambiguação usa "Quero explicar" (nunca IDs técnicos).

Armadilha de idioma: "troque" é `troq`, não `troc` — regex de verbos deve cobrir `troc|troq`.

Testes: `src/lib/nexora-edit/__tests__/edit-engine-v52.test.ts`.
