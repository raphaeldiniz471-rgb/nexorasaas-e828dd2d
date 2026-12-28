---
name: Codegen Semantic Fidelity Hardening
description: Correções de fidelidade semântica do Codegen — permissões, fonte única de runtime, soberania de ações, transições, tokens, auditoria de falha e rollback.
type: feature
---

# Fidelidade Semântica do Codegen (hardening)

1. **Permissões** — `readPermissions` aceita `create`/`can_create`/`canCreate` (idem view/update/delete/transition). Sem colapso para view-only.
2. **Fonte única** — `NormalizerInput.runtime` (`system_roles`, `system_permissions`, `system_states`, `system_flows`) tem PRECEDÊNCIA sobre `manifest`. Carregado por `loadRuntime()` em `project-codegen.server.ts`.
3. **USER_INTENT_SOVEREIGNTY** — se a seção declara `props.actions` (ou `buttons`) como array, NENHUMA ação implícita é adicionada.
4. **Transições** — `system_states` reordena estados (initial → meio → terminal) e gera flows implícitos reais.
5. **Design tokens** — `readTokens` lê `manifest.blueprint.design` (a MESMA fonte do Preview) antes de qualquer default.
6. **Staleness** — `getProjectCodeStatus()` compara `spec.version` × `build.spec_version`; aba Código exibe aviso de código defasado.
7. **Auditoria de falha + rollback** — falhas gravam linha `status='failed'` com `failure_code`; `rollbackProjectCode()` promove build anterior (histórico preservado). RPCs: `getCodeBuildStatus`, `rollbackCodeBuild`.
8. **Materialização em lote** — `materializeProjectPages` usa 1 insert de páginas + inserts de componentes em chunks de 200.

Testes: `src/lib/codegen/semantic-fidelity.test.ts` (8) + `semantic-codegen.test.ts` (15) — 23/23.
