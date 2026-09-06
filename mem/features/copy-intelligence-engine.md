---
name: Copy Intelligence Engine
description: Motor determinístico de copy estratégica (intenção→conceito→copy→auditoria) usado no Criador de Sites
type: feature
---
`src/lib/copy-intelligence.server.ts`: prompt → intenção (objetivo, tom, público, posicionamento) → conceito central → copy por seção → auditoria (genericidade, repetição, tamanho mobile, CTA específico, vocabulário do nicho) com até 4 variantes determinísticas.

- `buildCopyStrategy()` retorna hero (eyebrow/headline/sub/CTAs), intro, story, benefícios, CTA final, `sectionPurpose`, `lexicon`, `imagePolicy`.
- `copyStrategyDirective()` injeta a estratégia no `strictUserPrompt` de `ai-builder.functions.ts`.
- `SiteContext.copy` no `website-semantic-fallback.server.ts`; `vocabOf(ctx)` faz a copy vencer o vocabulário genérico do nicho.
- Proibições: copy genérica ("qualidade que você merece", "clique aqui"...), seção sem função, depoimento inventado sem rótulo demonstrativo.
- Testes: `src/lib/__tests__/copy-intelligence.test.ts`.

## Brand Identity (regras 25–35)
`src/lib/brand-identity.ts`: `extractBrandIdentity(prompt)` lê o prompt inteiro (declaração explícita, CAIXA ALTA, aspas, "para a barbearia X"), preserva a escrita original, detecta o tipo de negócio e, sem nome informado, devolve placeholder editável (`[Nome da barbearia]`) — nunca um nome inventado. `auditBrandConsistency`/`enforceBrandConsistency` validam header, hero, footer, SEO e removem nomes genéricos antes da entrega. Consumidores: `ai-builder.functions.ts` (`inferFallbackBrand`, validação final), `architecture-resolver.server.ts`, `application-spec.server.ts`, e o `copyStrategyDirective`.
