---
name: Generation Integrity / Final Hardening
description: Camada final — proveniência absoluta de fatos, extração de fragmentos, recompose local e gate de integridade com 8 dimensões
type: feature
---
Fluxo final: rawPrompt → V40 → V40.1 → V40.2 firewall → **ProvenanceLedger** → geração → V41 fidelity → **Integrity Gate** → APPROVED / RECOMPOSE / SAFE_FALLBACK.

Módulo: `src/lib/generation-integrity/` (`types.ts`, `fragments.ts`, `provenance.ts`, `unknown-facts.ts`, `local-recompose.ts`, `integrity-gate.ts`, `index.ts`).

Regras:
- **A IA pode criar linguagem; a IA não pode criar fatos.** Toda unidade factual tem `source` (`USER_PROVIDED | AI_DERIVED | SYSTEM_DEFAULT | UNKNOWN`), `derivedFrom`, `publishable`, `derivable`. Sem evidência no ledger → bloqueio CRITICAL.
- Fatos gated: preço, telefone, e-mail, endereço, CEP, horário, promoção, anos de experiência, clientes, notas, prêmios, certificados, unidades, equipe, %, garantia.
- **Fragmentos semânticos**: frase mista ("Crie um site para a Torque Garage, uma oficina…") é dividida em `instruction` + `factual`; o fato sobrevive, a instrução é redigida fora.
- `sessionContext`/briefing entram pela MESMA cadeia (classificação → sanitização → proveniência → firewall), nunca como segunda entrada crua.
- **Local recompose**: violações CRITICAL/HIGH isoladas são corrigidas por cirurgia no nó contaminado, antes de qualquer regeneração global; só aceita se o score não piorar.
- **Integrity Gate** pontua 8 dimensões (semantic, factual, instruction, brand, structural, copy, provenance, visualIntent) + `overallIntegrityScore`, expõe `checklist` e `rawPromptUsageInGeneration`. `publishBlocked` considera `integrity.approved`.
- Marca imutável inclui slogans fornecidos; nomes compostos, com número ou em outro idioma são protegidos contra fragmentação.

Testes: `src/lib/generation-integrity/__tests__/generation-integrity.test.ts` (21) e `benchmark.test.ts` (52 — 20 prompts reais, 10 casos de alucinação, criatividade livre). Benchmark: média 98, mínimo 94.
