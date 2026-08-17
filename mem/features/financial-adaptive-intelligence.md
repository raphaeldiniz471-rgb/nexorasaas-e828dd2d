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
