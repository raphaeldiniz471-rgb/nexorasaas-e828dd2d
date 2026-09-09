---
name: Legibilidade e fundo obrigatórios nos sites gerados
description: Proibido site claro com texto claro, e proibido fundo chapado/sem presença visual; regra permanente de contraste e ambiente.
type: constraint
---
PROIBIDO (aprendizado definitivo, reprovado pelo usuário em 09/09/2026):
- Texto claro (branco/cinza claro) sobre fundo claro — títulos hero sumindo.
- Gradiente/`background-clip:text` que apaga o título em fundo claro.
- Site nascer sem fundo, ou com fundo branco/quase branco chapado ("sem graça").

OBRIGATÓRIO:
- Todo site recebe fundo com presença visual: foto de catálogo do nicho ou cena
  ambiente em gradientes derivados da paleta (accent) — nunca branco liso.
- Contraste calculado por luminância WCAG: fundo claro → texto escuro
  (`#0b0f14`); fundo escuro → texto claro. Aplicado com `!important` e
  `-webkit-text-fill-color` para vencer estilos inline e gradientes.
- Implementação: `src/lib/site-image-utils.ts` (`ambientBackground`,
  `heroBackgroundStyle`, `SITE_ORGANIZATION_VERSION`). Ao mudar regra visual,
  incrementar a versão para reprocessar HTML persistido.
