---
name: Copy Engine V44
description: Geração de copy dos sites a partir do prompt, com composição combinatória por nicho quando falta contexto.
type: feature
---

`src/lib/copy-engine.server.ts` é a fonte única da copy dos sites gerados (hero, intro, serviços, benefícios, método, história, FAQ, CTA, depoimentos demonstrativos).

Regras:
- **Prompt soberano**: sinais explícitos (oferta, público, cidade, serviços, diferenciais) extraídos por `extractPromptSignals` sempre vencem o léxico. Com público explícito, a headline obrigatoriamente o cita.
- **Falta de contexto nunca gera template repetido**: `buildCopyPack` compõe a copy por combinação determinística de estruturas de frase × léxico de nicho, semeada por `niche+brand+prompt+copySeed`. Cada criação recebe seed nova (`project.id|timestamp`), então dois sites do mesmo nicho nunca saem com a mesma copy.
- Escala: >100 mil combinações por nicho (barbearia ~2,9e8; léxico universal ~2,9e9). 12 nichos com léxico dedicado + fallback universal com aliases.
- **Zero fatos inventados**: sem preço, telefone, endereço, métrica, prêmio ou depoimento real. Depoimentos gerados seguem marcados como demonstrativos.
- Cidade aparece uma vez só; títulos de benefício nunca terminam em preposição/artigo.

Integração: `SiteContext.prompt` e `SiteContext.copySeed` (`website-semantic-fallback.server.ts`), preenchidos em `ai-builder.functions.ts`. `vocabFor(ctx)` delega 100% ao Copy Engine — os antigos `GENERIC`/`VOCAB` hardcoded foram removidos.

Testes: `src/lib/__tests__/copy-engine.test.ts`.
