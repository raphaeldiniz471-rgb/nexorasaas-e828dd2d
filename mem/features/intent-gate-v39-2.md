---
name: Intent Gate V39.2
description: Pedido explícito de site nunca abre a entrevista de SaaS; só sinais reais de software acionam discovery
type: feature
---
Arquivo: `src/lib/project-intent-classifier.ts`.

Regras de `requiresDiscoveryInterview`:
- `application` → sempre bypass.
- `saas`/`marketplace`/`internal` → entrevista só se o prompt não for autossuficiente.
- `website`/`ecommerce`: se `EXPLICIT_WEBSITE_RX` casar (site, website, landing page, hotsite, one page, página institucional, portfólio) → NUNCA abre entrevista.
- Sem pedido explícito de site, exige ≥2 `SOFTWARE_SIGNALS` reais (multi-tenant, assinatura recorrente, login/cadastro de usuários, painel administrativo, dashboard com dados, banco de dados, permissões/perfis de acesso, CRUD/API/autenticação).
- Palavras de marketing como "planos", "agendamento" e "painel" isoladas NÃO transformam site em SaaS.

Regressão: `src/lib/__tests__/site-auto-flow.test.ts` (prompt longo de barbearia continua `website` e sem entrevista).
