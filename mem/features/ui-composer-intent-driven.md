---
name: UI Composer dirigido por intenção
description: Landing, auth, CRUD e microcopy nascem do Documento Mestre com evidência (why/evidence); sem SIGNATURE_POOL, pools de frases ou RNG de conteúdo
type: feature
---
`src/lib/ui-intent-composer.server.ts` é a fonte de decisão de UI: `buildProjectIntent(spec)` lê o Documento Mestre + manifests e alimenta `landingPlan`, `heroCopy`, `ctaCopy`, `faqFromIntent`, `crudLayoutFor`, `crudBlocks`, `authProps`, `emptyCopy`.

Regras:
- Cada bloco carrega `why` + `evidence` (campo do MD/manifest). Sem evidência → bloco não existe.
- Landing: ordem e seções derivam da substância (problema → módulos → automações → IA → integrações → KPIs → perfis → prova → pricing → faq → cta). Papéis obrigatórios do contrato R24 só entram com justificativa explícita "camada MARKETING obrigatória".
- CRUD: layout varia por semântica da entidade (agenda, board, map, gallery, timeline, wizard, cards, ops, table).
- Dashboard: sem `SIGNATURE_POOL` e sem shuffle — só KPIs/gráficos/listas do FrontendManifest + widgets operacionais do vocabulário real.
- Auth: microcopy/branding de `authProps` (nome, slogan, público, módulos, paleta, tipografia).
- Página `notificacoes` só existe com automações/IA/integrações declaradas.
- RNG permanece apenas para arquitetura/estilo visual (design-architecture-engine) e imagens — nunca para conteúdo.
- Fallbacks legados (NicheBlueprint/pools) só quando `buildProjectIntent` retorna null (sem Documento Mestre).
