---
name: Semantic Context Sanitizer V40.1
description: Separa input do usuário, metadados internos e conteúdo publicável antes da geração; valida identidade de marca e bloqueia vazamento semântico
type: feature
---
Módulo: `src/lib/semantic-sanitizer/` (`types.ts`, `patterns.ts`, `classifier.ts`, `brand-validation.ts`, `sanitizer.ts`, `index.ts`).

Fluxo: Prompt → V40 Interpreter → Semantic Context → **V40.1 Sanitizer** → Clean Generation Context → V39 → geração → V41 (inclui `SemanticLeakageAuditor`).

Regras:
- INPUT DO USUÁRIO ≠ METADADO INTERNO ≠ CONTEÚDO PUBLICÁVEL. Rótulo, chave, classificação ou instrução nunca vira copy só por ter sido usado na interpretação.
- Cada unidade: `{ value, semanticType, source, confidence, publishable }`. Tipos publicáveis: BRAND_IDENTITY, BUSINESS_FACT, SERVICE, PRODUCT, AUDIENCE, POSITIONING, SOCIAL_PROOF, CONTACT, LOCATION, CONTENT.
- "Deseja/quer transmitir X" → `desiredFeeling`/tom; jamais `brand_name` nem heading/rodapé.
- Marca exige evidência literal no prompt e passa por `validateBrandName` (corta na fronteira de frase, remove artigos, rejeita tokens contaminados). Sem evidência → `unknown`, nunca inventar.
- Rótulos de UI ("Serviços", "Depoimentos", "Contato", "Sobre", "Diferenciais", "Próximo passo") são conceitos estruturais, não dados; sozinhos não criam serviço, depoimento ou contato.
- Objetivo de negócio ("aumentar o movimento pela manhã" → `increase_morning_traffic`) molda a experiência, não vira texto literal.
- Prompt bruto não é banco de copy: interpretação usa `rawPrompt`, geração usa contexto sanitizado.
- Na dúvida entre publicar e não publicar informação não essencial: não publicar.

V41: `src/lib/generation-fidelity/leakage-auditor.ts` — códigos `SEMANTIC_LEAKAGE_INSTRUCTION`, `_INTERNAL_FIELD`, `_INSTRUCTION_HEADING`, `_TONE_AS_COPY`, `_FOOTER`, `_PLACEHOLDER`, `_RAW_PROMPT` (CRITICAL, salvo placeholder = HIGH) → recompose.

Testes: `src/lib/semantic-sanitizer/__tests__/semantic-sanitizer.test.ts` (17), incluindo o caso real Aurora Café.
