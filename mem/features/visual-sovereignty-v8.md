---
name: Visual Sovereignty V8
description: Eliminação do legacy visual, camada de compliance canônica, migração legada e métricas reais de diversidade.
type: feature
---

# NEXORA V8 — SOBERANIA VISUAL TOTAL

## Autoridade única
`prompt → visual plan canônico → ProjectDesignTokens → Architecture Director → Renderer Registry → DOM`.
Nenhuma camada abaixo pode inventar fonte, paleta, container, radius, sombra ou layout.

## Implementado
- `src/lib/visual-compliance.server.ts` — audita `plan ↔ tokens ↔ constraints ↔ blueprint ↔ CSS ↔ DOM`;
  categorias: identity-drift, constraint-violation, renderer-bypass, legacy-visual-authority,
  hardcoded-visual-value, token-mismatch, blueprint-drift. Contexto canônico ausente em projeto
  moderno = erro controlado `CANONICAL_CONTEXT_MISSING` (nunca default visual).
- `src/lib/visual-intent/legacy-migration.server.ts` — extrai sinais visuais legados, deriva plano/tokens/
  blueprint canônicos e persiste snapshot; falha mantém `legacy=true` com motivo explícito.
- `src/lib/architecture-director/diversity-metrics.ts` — métricas reais; sem amostra o valor é
  literalmente `NOT_MEASURED` (proibido número inventado).
- Removidos: `buildLocalBuilderHtml` (gerador de emergência com template fixo) e `NICHE_COPY`
  (copy por nicho) em `ai-builder.functions.ts`.
- Renderer: `ProjectTokenStyle` agora traduz utilitários de identidade (`max-w-*`, `gap-*`, `py-*`,
  `text-3xl/4xl/5xl`, `duration-*`) para variáveis `--nx-*`; corrigido `--nx-container-max`
  inexistente para `--nx-container` (o token de container não estava sendo aplicado).
- Seções criadas por Chat Edit carregam `data-kind`/`data-purpose`/`data-conversion-role`/`data-variant`
  e medidas via tokens.

## Regras permanentes
- Proibido criar segundo motor visual, segundo plano ou segundo conjunto de tokens.
- Proibido `!important` artístico (apenas reset de motion).
- Fallback e repair são plan-aware; nunca template universal.
