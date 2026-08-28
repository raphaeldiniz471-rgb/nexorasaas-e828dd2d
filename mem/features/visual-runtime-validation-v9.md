---
name: Visual Runtime Validation V9
description: Validação do site realmente renderizado (estilo efetivo), fingerprint de runtime, gate de publicação e diversidade medida.
type: feature
---

# NEXORA V9 — VISUAL RUNTIME VALIDATION ENGINE

Prova que a cadeia da V8 (`plano → tokens → blueprint → renderer → DOM/CSS`)
sobrevive ao **estilo efetivo**, não apenas ao HTML/CSS serializado.

## Módulos (`src/lib/visual-runtime/`)
- `dom-lite.ts` — árvore DOM + cascata CSS determinística (especificidade,
  `!important`, inline, herança, `var()`), usada onde não há navegador.
- `computed-style-auditor.ts` — `auditComputedStyles(html, {extraCss})` no
  worker/teste e `captureBrowserSnapshot(root, window)` quando há navegador real
  (`getComputedStyle`). Mesma estrutura `RuntimeSnapshot` nos dois casos.
- `runtime-visual-fingerprint.ts` — fingerprint INDEPENDENTE do plano/tokens,
  19 dimensões medidas (fonte, escala, container, ritmo, grid, gap, radius,
  sombra, ratio, alinhamento, motion, sequência de seções/variantes…).
- `runtime-constraint-validator.ts` — restrição do usuário validada contra o
  estilo efetivo, com evidência (`h1 { font-family: … }`).
- `runtime-diversity-auditor.ts` — convergência real; sem amostra = `NOT_MEASURED`.
- `runtime-gate.ts` — `PASS | REPAIR | BLOCK` + diretiva de reparo + telemetria.

## Integração
- `publishProject` (`src/lib/site-publish.functions.ts`) roda o gate em modo
  `strict` no caminho HTML: violação crítica **bloqueia a publicação** com o
  motivo em português; telemetria em `[publish][v9-runtime]`.
- Sem contexto canônico o gate NÃO inventa validação: reporta
  `CANONICAL_CONTEXT_MISSING` e pede migração.
- O visitante final nunca executa auditoria (`s/$slug` inalterado).

## Regras permanentes
- Proibido criar um segundo renderer ou um segundo auditor de runtime.
- Proibido afirmar "computed style de navegador" quando a medição veio da
  cascata determinística: `RuntimeSnapshot.source` diz sempre a origem.
- Métrica sem amostra é `NOT_MEASURED`, nunca número inventado.
