---
name: Website Structural Integrity Pipeline
description: Reconciliação estrutural planejado × renderizado, auto-repair semântico e fim do fallback destrutivo no AI Website Builder.
type: feature
---

Causa raiz da "preview incompleta": 189 artefatos `.js` obsoletos em `src/` sombreavam
os `.ts` atualizados (Vite resolve `.js` antes de `.ts`), fazendo o pipeline rodar código
antigo (ex.: `ui-composer.server.js` sem contrato de depoimentos). Todos removidos.

Regras permanentes:
- Nunca deixar `.js` compilado ao lado de um `.ts`/`.tsx` em `src/` (shadow module).
- `src/lib/website-structure-analyzer.ts` mede a ESTRUTURA REAL do HTML; nenhuma
  declaração ("proof") da IA conta como prova.
- `reconcileStages` compara COMPOSED → NORMALIZED → PERSISTED; qualquer queda de
  seções/imagens/depoimentos/CTAs = STRUCTURAL_LOSS.
- `evaluateContractCompliance` valida contra o contrato (home ≥ 8 seções, depoimentos
  obrigatórios) e dispara AUTO-REPAIR da menor unidade (só papéis ausentes).
- Fallback nunca reduz arquitetura: `buildSemanticSiteHtml` reconstrói pelo contrato,
  adaptado ao nicho; QualityGateFailure carrega `lastOutput` para reparo em vez de descarte.
- Perda estrutural não reparável ⇒ `publishBlocked: true` (nunca silenciosa).
- Depoimentos: até 8 itens; gerados são rotulados como demonstrativos; nenhum dado
  comercial (endereço, telefone, preço, métricas) é inventado.
