---
name: Conteúdo ilustrativo gerado é permitido
description: ALLOW_GENERATED_CONTENT=true — IA pode criar depoimentos, números, textos e seções ilustrativas; auditorias de "fato inventado" ficam inativas
type: constraint
---
O pipeline NÃO deve remover conteúdo fictício/ilustrativo dos sites gerados. O usuário pediu explicitamente que depoimentos, textos, números de apoio e seções de prova social gerados pela IA sejam mantidos.

**Regra:** `src/lib/generation-fidelity/content-policy.ts` com `ALLOW_GENERATED_CONTENT = true`. Quando true, `auditFacts`, `auditTestimonials`, auditorias de seções dependentes de dado e `auditUnknownFacts` retornam zero violações.

**O que permanece ativo:** proteção de marca (BRAND_*), vazamento de prompt bruto (RAW_PROMPT_LEAK), metadados internos (INTERNAL_METADATA_LEAK), conteúdo oculto, estrutura e intenção de conversão.

**Why:** o usuário reverteu a política "Zero Fake Data" — sites devem sair completos. **Nunca reativar** os blocos INVENTED_*/UNKNOWN_FACT sem pedido explícito.
