---
name: Motor de Copy Nativo (sem IA externa)
description: Toda a copy dos sites é escrita pelo motor determinístico da Nexora; nenhuma chamada a provedor externo no caminho de criação de sites.
type: feature
---
A criação de sites não chama IA externa. Em `src/lib/ai-builder.functions.ts`, `nativeCopyOnly` (padrão ativo; só desliga com `NEXORA_SITE_AI=1`) usa o HTML do `runGenerativeEngine` quando `evaluateProjectHtml` dá score >= 70; senão usa `buildSemanticSiteHtml`.

A copy vem de `buildSectionCopy`/`buildCopyBrief` (`src/lib/nexora-engine/copy-brief.ts`): prompt + intenção → título, abertura e fechamento por seção, sem inventar fatos.

`SiteContext.sectionCopy` leva essa copy ao gerador semântico; `withSectionCopy` em `src/lib/website-semantic-fallback.server.ts` injeta abertura/fechamento em todas as seções (classes `.nx-section-lead` / `.nx-section-closing`), sem duplicar. Testes: `src/lib/__tests__/native-copy-fallback.test.ts`.
