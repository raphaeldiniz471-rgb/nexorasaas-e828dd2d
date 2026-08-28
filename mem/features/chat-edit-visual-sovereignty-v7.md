---
name: Chat Edit Visual Sovereignty V7
description: Toda edição/regeneração do Chat Edit passa pelo CanonicalVisualPlan, tokens, constraints, fidelity gate e detector de bypass.
type: feature
---

# NEXORA V7 — CHAT EDIT VISUAL SOVEREIGNTY

Bypass fechado: nenhuma edição visual moderna altera o DOM sem passar pelo plano canônico.

- `src/lib/chat-edit/edit-intent.ts` — CONTENT_ONLY | VISUAL_LOCAL | VISUAL_GLOBAL | STRUCTURAL (determinístico, pt/en/es).
- `src/lib/chat-edit/protected-properties.ts` — propriedades de identidade (font, spacing, radius, align, width, grid, motion, shadow, ratio) são proibidas em patch CSS; `!important` sempre removido.
- `src/lib/chat-edit/visual-authority.ts` — resolve mudança visual → novos tokens (mesmo `planId`, `planVersion+1`), constraints `hard negative > edit preference`, CSS só via tokens, fidelity gate com repair e bloqueio, detector de `visualAuthorityViolations`.
- `src/lib/chat-edit/canonical-context.server.ts` — carrega/hidrata o plano (snapshot em `nexora_visual_intent.plan.canonical`); sem plano moderno ⇒ `legacy=true`.
- Seções novas do Chat Edit carregam `data-kind/data-purpose/data-conversion-role/data-variant` e usam variáveis de token.

Regras: conteúdo não altera fingerprint; edição visual sempre cria nova versão do plano; constraint só cai com contradição explícita do usuário.
