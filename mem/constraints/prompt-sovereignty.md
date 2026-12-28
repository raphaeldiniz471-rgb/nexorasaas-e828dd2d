---
name: Soberania do Prompt
description: O prompt integral do usuário é artefato obrigatório do Documento Mestre (meta.sourcePrompt)
type: constraint
---
Todo prompt enviado pelo usuário é preservado INTEGRALMENTE (sem resumo/reescrita) em `MasterDocument.meta.sourcePrompt` (ORIGINAL_USER_PROMPT).

- `auditMasterDocument` emite ERROR bloqueante se `meta.sourcePrompt` estiver ausente.
- `saveWizardMasterDocument` rejeita com `ORIGINAL_USER_PROMPT_REQUIRED`.
- Living Project Engine preserva o prompt original em toda atualização.
- Consumidores obrigatórios: `creative-director.server.ts` (injeta no prompt), `ProjectIntent.sourcePrompt`, `LandingBrief.sourcePrompt`, accessor `getSourcePrompt()`.

**Why:** nenhum motor pode trabalhar apenas com resumo — o pedido do usuário é soberano.
