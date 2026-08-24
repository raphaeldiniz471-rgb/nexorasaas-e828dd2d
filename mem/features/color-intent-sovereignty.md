---
name: Color Intent Sovereignty
description: Cor pedida no prompt vira paleta real do site (prevalece sobre defaults de nicho)
type: feature
---
`src/lib/color-intent.ts` extrai cores do prompt (PT/EN + hex + mood claro/escuro) e gera tokens (bg, surface, text, muted, accent, accent2).

Integração em `src/lib/ai-builder.functions.ts`:
- `lockedPalette()` usa `detectColorIntent()` antes de qualquer default → HTML local e `enforceLockedPaletteHtml` travam a cor pedida.
- `colorIntentDirective()` injetado no prompt do gerador (paleta obrigatória, proibido trocar de família de cor).

Regra: pedido de cor > paleta do nicho (`site-design-engine.server.ts`). Sem cor no prompt, o nicho decide.
