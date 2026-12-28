---
name: Content Preservation V1
description: Pedido original como fonte de verdade absoluta — sem limites de extração, filtro não-destrutivo e CONTENT_PRESERVATION_CHECK antes de salvar.
type: feature
---
- Sem limites artificiais: serviços, diferenciais, depoimentos, links, cores, fontes, horários, equipe, processo e FAQ aceitam quantidade dinâmica (slices removidos em `requirements.ts`, `briefing.ts`, `facts.ts`, `strategy.ts`, `copy-brief.ts`, `composition.ts`, `faq.ts`, `fidelity-final.ts`).
- `src/lib/nexora-engine/user-content.ts`: índice do pedido original (`setUserSourceOfTruth`, `isUserProvided`). O sanitizer só reprova texto do usuário em caso de vazamento interno — nunca por "genérico"/"curto".
- `src/lib/nexora-engine/content-preservation.ts`: `collectUserContent`, `checkContentPreservation` e `enforceContentPreservation` (reincorpora o ausente por destino natural: serviços, preços, contato, localização, depoimentos).
- Orquestrador registra `originalUserPrompt` no `EngineRun` e roda a preservação após o build; `ai-builder.functions.ts` roda o check depois do fidelity gate — vale também para o fallback.
- Testes: `src/lib/nexora-engine/__tests__/content-preservation.test.ts` (5/20/50 serviços, muitos diferenciais/depoimentos/links, prompt curto/longo, sem duplicação).
