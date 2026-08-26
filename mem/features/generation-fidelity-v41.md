---
name: Generation Fidelity Layer V41
description: Quality gate pós-geração que audita o site contra o contexto semântico V40 (identidade, fatos, seções, intenção, copy, metadata, restrições)
type: feature
---
Módulo: `src/lib/generation-fidelity/` (`types.ts`, `rules.ts`, `auditors.ts`, `score.ts`, `recompose.ts`, `auditor.ts`, `index.ts`).

Separação obrigatória: **V40 = interpretação · V39 = diferenciação/composição · V41 = fidelidade**. O V41 é gate, nunca gerador.

Fluxo: Prompt → V40 → contexto semântico → plano V39 → geração → **V41 audit** → PASS entrega / FAIL recompose (máx. 3) → safe fallback.

Regras:
- O que o sistema entendeu governa o que pode ser gerado; o site é avaliado contra o contexto V40, não contra o prompt bruto.
- Fatos comerciais (clientes, anos, faturamento, notas, prêmios, certificados, unidades, equipe, resultados, %, endereço, telefone, preço, promoção, garantia, parceiros) exigem fundamento; sem fonte → CRITICAL.
- Componente ≠ conteúdo: testimonials/reviews/pricing/team/awards/stats/cases/logos/certificates/results.
- `testimonial_data = unavailable` → nenhuma seção de depoimento, estrela, nome, cargo ou foto.
- Seções seguem `render | adapt | remove` do V40; seção `remove` renderizada = FAIL.
- Enchimento genérico ("Por que escolher nós" sem diferenciais, "Nossos números" sem números) = MEDIUM.
- Intenção: `conversionGoal` governa hierarquia e CTAs (booking/product_sale/lead_generation/contact/showcase/catalog).
- Severidade CRITICAL/HIGH reprova mesmo com score alto. Score por dimensão + `overall`.
- Safe fallback remove/neutraliza; nunca preenche. Site menor e fiel > site maior com invenção.
- Regra de ouro: criatividade livre na forma, restrita nos fatos.

Integração: `src/lib/ai-builder.functions.ts` (após `extractHtml`) roda o gate, recompõe via aiGateway e só aceita a recomposição quando o score melhora; `publishBlocked` passa a considerar `fidelity.passed`; o retorno inclui `fidelity`. Testes: `src/lib/generation-fidelity/__tests__/generation-fidelity.test.ts` (25).
