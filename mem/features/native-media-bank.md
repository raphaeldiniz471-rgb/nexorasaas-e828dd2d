---
name: Banco Nativo de Imagens (Media Bank)
description: Banco de ~1.200 fotos livres verificadas por 50 nichos, usado pela galeria e pela geração de sites.
type: feature
---

Arquivos:
- `src/lib/media-bank.generated.server.ts` — banco gerado (1.193 fotos, 50 nichos). Não editar à mão.
- `src/lib/media-bank.server.ts` — resolver de nicho (`resolveBankNiche`) + seleção determinística (`pickBankImages`).

Regras:
- Fonte: Openverse / Creative Commons com filtro `license_type=commercial`, resolução mínima 1000x600, URL verificada (HTTP 200 + content-type de imagem) e filtro de conteúdo impróprio. Zero dependência de chave externa.
- Seleção é determinística por projeto (seed = projectId) → mesma galeria ao reabrir, variedade entre projetos diferentes.
- Consumidores: `getIntelligentSuggestions` (biblioteca de mídia, 60 sugestões) e `site-image-search.server.ts` (`pickNicheImages` + `searchAndStoreSiteImages`), sempre respeitando isolamento de nicho.
- Para ampliar: rodar novamente o harvester (queries por nicho no Openverse) e regravar o arquivo gerado; nunca inventar URLs.
