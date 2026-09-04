---
name: Robustez de linguagem do prompt (cor e edição de fundo)
description: Regras para o Nexora entender prompts reais — plural, acento e pedidos de fundo do site inteiro.
type: feature
---
O usuário escreve como fala. Toda detecção semântica (cor, estilo, alvo) deve tolerar:
- plural e concordância ("verdes claro", "dourados", "azuis");
- acentuação opcional ("âmbar" = "ambar", "lilás" = "lilas");
- modificador de tom junto ao nome ("verde claro" → tom claro; "azul escuro" → tom escuro).

Implementado em `src/lib/color-intent.ts` (HUE_SEEDS + compilação de regex com `(?:s|es|is)?` e deburr).

Edição por chat de fundo: `body{background}` sozinho NÃO muda o site, pois header/main/section/footer/cards têm background próprio.
`pageBackgroundCss()` em `src/lib/site-chat-edit.server.ts` aplica fundo em `html,body`, zera background dos blocos e recalcula contraste (texto, muted, superfícies, bordas) pela luminância. "fundo escuro"/"fundo claro" valem mesmo sem cor nomeada.

Testes: `src/lib/__tests__/color-intent-robustness.test.ts`.
