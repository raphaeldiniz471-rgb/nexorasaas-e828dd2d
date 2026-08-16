---
name: Architecture Contract + E2E Architecture Validation
description: Contrato arquitetural único (Resolver → Composer → DB → Navegação → Render) e suíte de validação comportamental de 16 cenários.
type: feature
---

Módulos: `src/lib/architecture-contract.server.ts`, suíte `scripts/architecture-e2e-validation.ts`.

- `buildArchitectureContract(plan)` gera ArchitectureContract (project_name, experience_type, primary_goal canônico conversion/institutional, confidence, pages[page_id/name/slug/purpose/primary_goal/navigation_label], navigation, content/conversion strategy, design_direction).
- `enforceArchitectureContract` aplica o contrato ao `siteArchitectureContract` do Master Document: LANDING_PAGE → 1 página; SITE_MULTIPAGE → páginas do contrato materializadas, páginas fora do contrato podadas, Home obrigatória, ordem/prioridade do contrato. Vale também para sites SaaS.
- `validateArchitecturePipeline` classifica PASS / ARCHITECTURE_MISMATCH / COMPOSER_MISMATCH / PERSISTENCE_MISMATCH / NAVIGATION_MISMATCH / RENDER_MISMATCH.
- Resolver: detecção de indústria com fronteira de palavra ("recursos" não é "curso"); empate resolvido por 2+ áreas de conteúdo → SITE_MULTIPAGE; PAGE_TERMS incluem recursos e integrações.
- Resultado: 16/16 cenários PASS, consistência end-to-end 100%. O contrato decide QUAL experiência; Design Directive/Section Layout Engine continuam decidindo COMO.
