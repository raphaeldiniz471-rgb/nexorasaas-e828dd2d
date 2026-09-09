---
name: Áreas degeneradas proibidas nos sites
description: Três defeitos que nunca podem existir em site gerado, em qualquer nicho.
type: constraint
---
Proibido em qualquer site gerado (independente do nicho):
1. Coluna vazia/fantasma com imagem estreita ao lado de cards — seções com cards recebem a imagem ABAIXO, em largura total.
2. Texto repetido idêntico na mesma seção e seções "casca" (título + conteúdo quase inexistente) — removidas.
3. Listas de conteúdo (serviços, benefícios) preenchidas com itens de menu ("Início", "Sobre nós") ou fragmentos sem sentido — itens e, se sobrar lixo, a seção inteira são removidos.

**Onde:** `stripDegenerateBlocks` em `src/lib/site-image-utils.ts`, dentro de `organizeSiteHtml` (pipeline canônico prévia == publicado). Versão `SITE_ORGANIZATION_VERSION` deve subir a cada mudança de regra.
