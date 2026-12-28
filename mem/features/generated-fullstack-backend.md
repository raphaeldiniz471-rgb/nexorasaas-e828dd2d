---
name: Generated Fullstack Backend
description: Projetos gerados emitem backend real (schema SQL+RLS, API, validação, auditoria, billing) com gate de paridade e evolução de código pelo chat.
type: feature
---
Etapas 1–5 implementadas em `src/lib/codegen/backend-emitters.ts`:
- `server/schema.sql`: tabela por entidade (tenant_id, user_id, state, timestamps, índices), GRANTs, RLS + policies por tenant, trigger updated_at; `app_memberships` + `app_current_tenant()`/`app_has_role()`; camada empresarial `app_audit_log`, `app_plans` (seeds free/pro/business), `app_subscriptions`, `app_webhook_events`, `app_email_outbox`.
- `server/api.ts`: handlers reais de `GET/POST /records`, `PATCH/DELETE /records/:id`, `POST /records/:id/transition`, `POST /auth/sign-in|sign-out`; autorização via matriz (`server/policy.ts`), validação server-side (`server/validation.ts`), transições só pela máquina de estados, auditoria em toda mutação (`server/audit.ts`).
- `server/db.ts` (cliente do usuário via bearer + admin), `server/index.ts` (fetch handler), `server/api.test.ts`, `.env.example`.

Gate de build: `validateApiParity` em `semantic-codegen.ts` reprova build (`API_CONTRACT_MISMATCH`) se rota consumida pelo cliente não tiver handler, ou tabela sem RLS/GRANT.

Cliente gerado envia `Authorization: Bearer` a partir de `localStorage["nexora.session"].accessToken`.

Evolução por chat sobre código real: `src/lib/code-chat-edit.server.ts` (planner determinístico: tokens de tema, substituição textual, escopo por arquivo) + `src/lib/code-chat-edit.functions.ts` (nova build versionada em `project_code_builds`/`project_files`, revalidação estrutural e de paridade, mensagens no chat). UI na aba Código (`system-code-tab.tsx`).

Testes: `src/lib/codegen/backend-fullstack.test.ts` (10 casos, determinismo incluído).
