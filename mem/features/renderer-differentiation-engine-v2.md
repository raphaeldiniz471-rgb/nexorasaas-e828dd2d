---
name: Renderer Differentiation Engine V2
description: Camada de renderização orientada por kind e blueprint; proibido colapsar kinds diferentes em HeroBlock.
type: feature
---
Módulo: `src/lib/renderer/renderer-registry.ts` (puro/testável) + renderers dedicados em `src/components/ai-builder/system-render-engine.tsx`.

Regras permanentes:
- Autoridade: Architecture Director → pageBlueprint → section blueprint → kind → renderer dedicado. O renderer interpreta arquitetura; nunca a recria.
- Proibido kind desconhecido → Hero. Kind sem renderer = estado explícito `UnsupportedKind` + telemetria (`recordRenderEvent`, `rendererTelemetry`).
- Cada kind semanticamente distinto tem renderer próprio: Hero, Banner, Benefits, Features, Testimonials, FAQ, CTA, Plans, Footer (landmark real), Search, CommerceHome, Steps, Gallery, Cards, Table…
- Metadados do Director (`purpose`, `reason`, `sourceSignals`, `conversionRole`, `contentRequirements`) atravessam a renderização via `readSectionBlueprintMeta` e definem variação determinística (`variantFor`) — nunca aleatória.
- Sem blueprint = caminho legado explícito (`resolution.legacy = true`); com blueprint jamais cai no legado.
- Renderer nunca fabrica depoimento, estatística ou cliente: sem conteúdo → estado vazio neutro.

Testes: `src/lib/__tests__/renderer-differentiation.test.ts` (12 testes: kind isolation, unknown kind, ordem do blueprint, preservação de metadados, anti-convergência em 5 arquiteturas, legado).
