---
name: Role Experience por Verbos
description: Experiência de cada perfil (quick actions, cards, KPIs, widgets, nav, home) é derivada dos verbos das permissões, nunca da existência do módulo
type: feature
---
Cadeia obrigatória: **Perfil → Permissões → Verbos → Experiência**. Nunca Perfil → Módulo → Experiência.

`src/lib/role-capability-matrix.server.ts` é a matriz oficial de verbos (`create, update, delete, read, approve, reject, publish, export, import, manage, finance, admin, configure, custom`).
- `deriveCapabilities(perms, authority)`: CRUD declarado + verbos de autoridade (só se houver escrita no módulo).
- Quick actions têm categorias (criar/editar/consultar/aprovar/financeiro/exportar/comunicacao/configuracao), cada uma com verbos exigidos; `classifyQuickAction` valida ações herdadas das business rules.
- KPIs classificados em tiers (financeiro→finance, gestao→manage, operacao→create, pessoal→read); widgets via `WIDGET_VERBS`; navegação via `navIntentLabel`.
- Home interna por autoridade: gestao / coordenacao / operacao / atendimento / minha-area — nunca compartilhada.

`role-experience-engine.server.ts` consome tudo isso e o manifesto ganhou `cards` (id, título, objetivo, público, prioridade, verbos mínimos) e `home`. Auditoria bloqueia `ROLE_EXPERIENCE_ACTION_WITHOUT_VERBS`, `ROLE_EXPERIENCE_CARD_WITHOUT_CONTRACT`, `ROLE_EXPERIENCE_HOME_MISSING`, `ROLE_EXPERIENCE_SHARED_HOME`.

Testes: `src/lib/role-capability-matrix.test.ts`.
