---
name: Website Content Contract (depoimentos + texto/imagens)
description: Estrutura obrigatória de projetos SITE — título, texto principal, primeira imagem, área de depoimentos "O que nossos clientes falam sobre <nome>" e mais texto/imagens ao longo da página.
type: feature
---

Vale APENAS para projetos `website` / `landing_page`. NÃO se aplica a SaaS nem Application.

Estrutura obrigatória de cada página de site:
1. Título (hero) + texto principal;
2. Primeira imagem logo na abertura;
3. Área de depoimentos com headline `O que nossos clientes falam sobre <nome do site>`;
4. Mais blocos de texto e imagens distribuídos ao longo da página (nunca duas imagens adjacentes).

Implementação:
- `src/lib/website-structural-contract.server.ts`: `testimonials` incluído em todos os `CONTENT_FLOW`; `WEBSITE_MANDATORY_KINDS`; `testimonialsTitleFor(name)`; mínimos elevados (home 8, demais 5, target 7); `fillToMinimum` força depoimentos mesmo com mínimo já atingido.
- `src/lib/ui-composer.server.ts`: `isSiteProject` garante bloco `testimonials` na home/landing mesmo após recomposição; título canônico com o nome do negócio; cards via `generateNicheTestimonials`; `IMAGEABLE_KINDS` ampliado para sites; `websiteContentSections` distribui imagens em seções alternadas.
