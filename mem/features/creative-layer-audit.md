---
name: Auditoria Máxima da Camada Criativa
description: Suíte .audit-creative/ (fases 1-5) que valida autoridade criativa, diversidade, design premium, drift e AI look
type: feature
---
`bun .audit-creative/run-creative-audit.ts [porNicho=100]` roda as 5 fases sobre 10 nichos × N clientes determinísticos:
- FASE 1 `CREATIVE_AUTHORITY_VIOLATION` — scanner estático (`authority-scan.ts`) na superfície criativa (composer/renderer/frontend-engine); só `creative-*.ts` e `design-architecture-engine.ts` podem decidir cor/tipografia/arquitetura.
- FASE 2 `CREATIVE_DIVERSITY_FAILED` — Jaccard do `creativeFingerprint` intra-nicho, limite 0.72.
- FASE 3 `PREMIUM_DESIGN_FAILED` — 10 dimensões (`analyzers.ts`), mínimo 8/10.
- FASE 4 `CREATIVE_PIPELINE_DRIFT` — Blueprint congelado × UI materializada (arquitetura, ordem das seções, hero copy).
- FASE 5 `AI_LOOK_DETECTED` — copy genérica, copy desancorada da entrevista, landing rasa.

Resultado da linha de base (1000 projetos): drift 0, AI look 0, premium 8.72, diversidade média 0.33-0.47 com ~20 pares/nicho acima de 0.72; falhas conhecidas = cores/tipografias hardcoded em `frontend-engine.server.ts`, `decideArchitecture` local no `ui-composer.server.ts` e `bp.ui.components` vazio (FrontendManifest.screens não expõe `components`).
