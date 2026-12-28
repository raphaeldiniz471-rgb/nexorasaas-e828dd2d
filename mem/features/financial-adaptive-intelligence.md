---
name: Financial Adaptive Intelligence
description: Terminologia adaptativa ao documento, classificação essencial vs discricionária, recorrência acionável, oportunidades com economia determinística e gráfico consistente.
type: feature
---
Camada em `src/lib/financial-adaptive.server.ts`, consumida por `financial-analysis.server.ts` e validada em `financial-semantics.server.ts`.

Regras invioláveis:
- Nomenclatura da UI deriva do texto do documento (`detectTerminology`), nunca fixa.
- `classifyExpenseType`: ESSENTIAL | CONTRACTUAL | DISCRETIONARY | VARIABLE | TRANSFER | UNKNOWN.
- Recorrência ≠ oportunidade: aluguel, água, energia, saúde, mercado, impostos e educação nunca são sugestões de corte (`ESSENTIAL_CATEGORY_RE`).
- Economia só é afirmada com cálculo determinístico (ex.: assinaturas duplicadas). Sem cálculo → "Potencial de economia: não estimado".
- Gráfico: máx. 6 fatias + "Outros" agrupado; soma em centavos = total de despesas; transferências internas excluídas.
- Histórico é snapshot imutável por `analysis_id`; abrir item do histórico recarrega a análise original.
- Validação de apresentação bloqueia: CHART_SUM_MISMATCH, CHART_PERCENT_MISMATCH, CHART_TRANSFER_INCLUDED, ESSENTIAL_AS_OPPORTUNITY, ESSENTIAL_AS_RECURRING_OPPORTUNITY, INVENTED_SAVING.
- Testes: `bun scripts/finance-adaptive-tests.ts` (35/35) e `bun scripts/finance-semantic-tests.ts` (48/48).

## Unified Opportunity/Insight Engine (fonte de verdade única)
`src/lib/financial-opportunity-engine.server.ts` é o único gerador de recomendações.
- "Insights & Sugestões" e "Oportunidades de economia" consomem o MESMO resultado.
- Proibido percentual arbitrário sobre total bruto de categoria (`CATEGORY_REDUCTION` não é mais emitido).
- Toda oportunidade carrega: source_transaction_ids, classification, base_amount, rule_id, percentage, calculated_saving, calculation_method, source_provenance, confidence.
- `validateOpportunity` bloqueia render: NO_PROVENANCE, UNVERIFIED_TRANSACTION, TRANSFER_AS_OPPORTUNITY, NON_DISCRETIONARY_IN_OPPORTUNITY, ESSENTIAL_AS_OPPORTUNITY, BASE_AMOUNT_MISMATCH, SAVING_WITHOUT_RULE, SAVING_EXCEEDS_BASE, PERCENT_ON_MIXED_CATEGORY.
- Única regra determinística ativa: DUPLICATE_SUBSCRIPTIONS. Sem regra → "Potencial de economia: não estimado" + motivo contextual.
- Pluralização correta obrigatória ("1 transação" / "2 transações").
- Testes: `bun scripts/finance-opportunity-tests.ts` (20/20).
