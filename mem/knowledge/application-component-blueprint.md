---
name: Application Component Blueprint
description: Contrato de composição dos componentes de um aplicativo (shell, home funcional, listas, formulários, bottom nav 3-5)
type: feature
---

Autoridade em código: `src/lib/application-component-blueprint.server.ts`, aplicado por
`buildApplicationUi()` (`application-ui-engine.server.ts`) via `withBlueprint()`.

Shell: header (marca + título de contexto + avatar), bottom nav no mobile / sidebar no desktop,
3–5 destinos (`buildMobileNav`), Perfil sempre por último.

Home = tela de trabalho: greeting-header, primary-cta acima da dobra, highlight-card do próximo
evento/registro, quick-actions-grid (4 atalhos), entity-carousel horizontal, quick-slots (chips),
secondary-section (fidelidade/histórico/resumo).

Listas: busca, filter chips, cards, empty state, FAB. Formulários: header, campos agrupados,
validação inline, submit sticky. Detalhe: header, key facts, timeline, ações. Calendário:
month strip, day view, slot picker, conflict check. Relatórios: KPIs, chart, filtro de período.

Regras: loading/empty/error/ready reais em toda tela; toque ≥44px; mobile-first; feedback
imediato após mutação; zero landing/onboarding/telas decorativas; zero dado fictício.
