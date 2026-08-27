---
name: Modo Ilustrativo (briefing raso)
description: Quando o prompt é mínimo, a geração pode criar conteúdo ilustrativo plausível, exceto dados de contato e promoções.
type: feature
---
Regra: se o prompt tem <=25 palavras e nenhum dado concreto (serviços, produtos, fatos, preços, depoimentos, contato, localização), o ledger marca `illustrative: true`.

Nesse modo:
- Permitido: serviços típicos, benefícios, números/faixas de preço coerentes, depoimentos curtos realistas, FAQs do setor.
- Sempre proibido: telefone, WhatsApp, e-mail, endereço, CEP, promoções/descontos inventados; lorem ipsum e nomes genéricos.
- Auditor de fidelidade filtra violações UNKNOWN_FACT/INVENTED (exceto contato/promoção) e a geração recebe a diretiva `[MODO ILUSTRATIVO — BRIEFING RASO]`.

Arquivos: `src/lib/generation-integrity/illustrative-mode.ts`, `provenance.ts`, `src/lib/generation-fidelity/auditor.ts`, `src/lib/ai-builder.functions.ts`.
