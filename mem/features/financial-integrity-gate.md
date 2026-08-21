---
name: Financial Document Integrity Gate
description: Regra soberana de leitura integral, estados do documento, fixtures versionadas e suporte OFX/XLSX na análise financeira.
type: feature
---

REGRA SOBERANA: a Nexora nunca apresenta análise financeira como completa sem ler e validar o documento inteiro.

- Fluxo obrigatório: Document Reader -> Integrity Validator (`src/lib/financial-document-state.server.ts`) -> Analysis Gate -> Financial Brain.
- Estados: DOCUMENT_COMPLETE_READ, DOCUMENT_INCOMPLETE, DOCUMENT_UNREADABLE, DOCUMENT_OCR_REQUIRED, DOCUMENT_LOW_CONFIDENCE, DOCUMENT_ANALYSIS_BLOCKED, DOCUMENT_COMPLETED.
- Bloqueio crítico: página sem camada de texto, página não processada, linha financeira não interpretada, proveniência incompleta, reconciliação/totais declarados divergentes, layout_confidence < 0.75.
- Gate roda ANTES do consumo de cota: documento incompleto não gasta crédito e nunca gera análise parcial silenciosa.
- "Saldo final/anterior/atual" é saldo de conta e não sobrescreve o KPI de resultado do período; só totalizadores de resultado ("Quanto sobrou", "Restante") fazem override.
- Modelo canônico único (`financial-canonical-model.ts`) para PDF, OFX (`financial-ofx-parser.server.ts`) e XLSX (`financial-xlsx-parser.server.ts`); adapter em `financial-canonical-adapter.server.ts`.
- Fixtures versionadas em `tests/fixtures/finance` (índice em `tests/fixtures/finance/index.ts`), geradas por `bun scripts/finance-fixture-generator.ts`. Proibido depender de /tmp.
- Suítes: finance-integrity-tests, finance-pipeline-tests, finance-production-audit, semantic/adaptive/terminology/opportunity/document-sovereignty.
- OCR ainda não implementado: PDF escaneado é bloqueio honesto (OCR_REQUIRED), nunca análise estimada.
