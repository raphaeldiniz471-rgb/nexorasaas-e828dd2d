---
name: Website Structural Contract
description: Contrato estrutural que impede colapso de sites em landing única, páginas CRUD e homes de uma seção.
type: feature
---

Módulo: `src/lib/website-structural-contract.server.ts` (consumido por `src/lib/ui-composer.server.ts`).

Causas-raiz corrigidas (auditoria PLANEJADO × GERADO):
1. Páginas internas do siteMap nasciam com `type: "detail"` → caíam no ramo CRUD (`detail/tabs/timeline/activity-feed`). Agora nascem como `type: "content"` e são roteadas para `websiteContentSections`, que usa `composeSiteArchitecture({currentPage})` + blueprint da página.
2. Contrato R24 injetava `planos`, `signup`, `login`, `recuperar-senha` em sites institucionais. Marketing site (`projectType` website/landing_page) recebe apenas `home`.
3. `isMinimalWebsite` colapsava a home em hero+cta. Agora há mínimo estrutural por tipo de página (home 6, demais 4) preenchido só com papéis planejados.
4. Hero duplicado (hero materializado + hero no plan) — `dedupeSingletonSections` e filtro no corpo.
5. Fallback de página vazia era `kpi-grid + activity-feed` (viés de app); em site é narrativo.
6. CTA nunca aparece antes do conteúdo — conversão fecha a narrativa.

`auditStructuralIntegrity` grava `spec.structuralIntegrity` (planned × generated, missing, losses) — perda estrutural deixa de ser silenciosa.
