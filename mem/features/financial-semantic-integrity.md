---
name: Financial Semantic Integrity Layer
description: Camada semântica determinística das Finanças — datas date-only, merchant/categoria, transferências, recorrência e insights com contrato numérico
type: feature
---
Fluxo obrigatório: DOCUMENTO → EXTRAÇÃO → FINANCIAL BRAIN → SEMANTIC INTEGRITY → MÉTRICAS → IA → UI.
A IA nunca compensa erro de parsing nem calcula números.

`src/lib/date-only.ts` (client-safe) e `src/lib/financial-semantics.server.ts`:
- Datas financeiras são date-only `YYYY-MM-DD`; formatação por string (`formatDateBR`), nunca `new Date(iso)` na UI.
- `parseSemanticParts` separa raw_description / normalized_description / merchant / category. Merchant genérico ("Conta mensal", "Conta reserva") ⇒ null. Nunca inventar merchant.
- `groupMerchants` agrupa por chave canônica (acentos/caixa/sufixo de filial); ordena por nº de transações → total → nome. Exclui transferências internas, tarifas e itens sem merchant.
- `detectRecurrence`: CONFIRMED só com ≥3 meses distintos (ou cadência semanal comprovada); 2 meses = POSSIBLE; mesmo mês = NONE. A UI só exibe CONFIRMED.
- Insights numéricos exigem `InsightContract` em centavos (`buildCategoryReduction`, `renderInsight`, `validateInsightText`); texto que não bater com o contrato é rejeitado.
- `isTableHeader` / `stripHeaderContamination` / `stripTrailingMeta` impedem cabeçalho e colunas Tipo/Forma de pagamento de virarem descrição ou source_text.
- `validateFinancialPresentation` valida totais, categorias, merchants, recorrência, maiores compras, formas de pagamento e datas antes da UI.

SOBERANIA DO DOCUMENTO (`src/lib/financial-document-read.server.ts`):
- `detectLiteralTerminology`/`applyLiteralTerminology`: rótulo literal do arquivo ("Salário", "Gastos", "Quanto sobrou") prevalece na apresentação sobre a nomenclatura canônica; só a partir de linhas "rótulo + valor", com source_text/source_page.
- `buildDocumentReadReport`: estágio DOCUMENT_COMPLETE_READ (total/processed pages, transações, headers/footers ignorados, proveniência, terminologia, reconciliação, período).
- `buildOutputTriad`: separa FACT / OBSERVATION / OPPORTUNITY; fato nunca vira recomendação; essencial/contratual só gera observação.

Regressão obrigatória: `bun scripts/finance-document-sovereignty-tests.ts` (28/28); `bun scripts/finance-semantic-tests.ts` (56/56) e `bun scripts/finance-pipeline-tests.ts` (20/20, fixtures em /tmp/fin).
