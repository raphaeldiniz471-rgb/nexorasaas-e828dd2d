---
name: Shadow JS Resolution Order
description: Vite resolvia .js antes de .ts e artefatos sombra em src/lib sequestravam os módulos TypeScript reais
type: constraint
---
Existem 181 arquivos `.js` em `src/lib` com gêmeo `.ts` (artefatos antigos). A ordem padrão do Vite (`.js` antes de `.ts`) fazia com que 151 imports extensionless carregassem o `.js` OBSOLETO em runtime — anulando correções feitas no `.ts`.

- Correção mínima aplicada: `vite.config.ts` → `vite.resolve.extensions = ['.mts','.ts','.tsx','.mjs','.js','.jsx','.json']`. Provado por sonda de resolução (JS → TS).
- NUNCA reverter essa ordem enquanto existirem shadows.
- Não apagar os 181 `.js` em massa; classificados como DUPLICATE/INERT. Remover só com prova individual.
