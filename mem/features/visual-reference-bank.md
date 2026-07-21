---
name: Banco Inteligente de Referências Visuais
description: Memória permanente de inspiração visual do Criador de SaaS — analisa, cura por qualidade/diversidade, expande automaticamente e é consultada antes de compor UI. Referências servem APENAS como inspiração, nunca cópia; respostas do wizard sobrepõem sempre.
type: feature
---

# Banco Inteligente de Referências Visuais

## Objetivo
Dar ao cérebro do Criador de SaaS uma memória visual permanente, categorizada
por superfície (landing, dashboard, CRM, forms, mobile, etc.) e por nicho, que
inspire cada geração sem jamais copiar.

## Arquitetura
- Tabela `public.nexora_visual_references` (RLS: admin gerencia, service_role total).
- Bucket privado `nexora-visual-refs` (uploads administrativos).
- Motor: `src/lib/visual-reference-bank.server.ts`
  - `analyzeReference(url)` — analisa via Lovable AI (Gemini) e retorna
    categoria, nicho, device, paleta, tags, quality_score e diversity_hash.
  - `ingestReference({ imageUrl, source, hintNiche })` — quality gate
    (score ≥ 0.75, sem "amateur/cluttered/broken") + checagem de diversidade
    (duplicate se ≥5 refs com mesmo hash na categoria/nicho).
  - `findReferences({ niche, category, device, limit })` — busca com fallback
    para nicho genérico e diversifica resultados por hash.
  - `expandLibrary({ category, niche, count })` — gera novas referências via
    `openai/gpt-image-2` para nichos/categorias carentes.
  - `runLibraryTick()` — cron: identifica pares (categoria×nicho) abaixo de
    `TARGET_PER_PAIR=6` e expande até `MAX_EXPAND_PER_TICK=12` por rodada.
  - `buildReferenceBriefing(refs)` — resume as referências como texto de
    inspiração para o agente de UI.
- Server functions: `src/lib/visual-reference-bank.functions.ts`
  (`ingestVisualReference`, `queryVisualReferences`, `tickVisualReferenceExpansion`).
- Hook público: `POST /api/public/hooks/visual-reference-tick` (protegido por
  `NEXORA_RENDER_SECRET`), pronto para pg_cron.

## Integração no pipeline
`src/lib/saas-pipeline.server.ts` → `runSaasPipeline` consulta o banco (dashboard
+ landing por nicho) logo após o niche_knowledge agent e injeta `visualReferences`
e `referenceBriefing` no relatório do agente, disponível para o cérebro no compose
da UI.

## Regra do cérebro
`SAAS_BRAIN_RULES.visual_reference_bank` (em `src/lib/saas-brain-directive.ts`):
consultar antes de compor UI; usar apenas como inspiração; nunca copiar
literalmente; wizard user_answers sempre vence; diversidade obrigatória;
quality gate obrigatório; expansão contínua via runLibraryTick.

## Constraint permanente
Nunca reproduzir literalmente componentes/copy/paleta/imagens das referências.
Nunca expor URLs ao usuário final. Sempre subordinar à
`user_answers_source_of_truth`.
