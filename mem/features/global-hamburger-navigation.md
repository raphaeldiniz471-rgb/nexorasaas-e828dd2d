---
name: Regra global de navegação (menu ☰)
description: Todo site gerado nasce com header minimalista [LOGO]...[☰] e Serviços/Depoimentos/Contato só dentro do menu, como áreas independentes.
type: feature
---
Módulo: `src/lib/site-nav-menu.ts` (`applyHamburgerNav`), aplicado em `organizeSiteHtml` (reparo/geração, `site-image-utils.ts`) e em `preparePublishedHtml` (`published-site.ts`, cobre publicados e preview público). Função pura e idempotente (bloco `<!--nx-menu-->`).

Regras: links Serviços/Depoimentos/Contato são removidos do header; botão `.nx-menu-btn` é sempre o último filho do header (flex + `margin-left:auto`, canto superior direito em desktop/tablet/mobile, alvo ≥44px); painel lateral herda tokens do projeto (`--nx-surface`/`--nx-text`), com scrim, animação, ESC, foco cíclico, fechar ao clicar fora/selecionar. Cada item abre uma ÁREA independente (demais `main>section` ocultas, `pushState` para `/servicos|/depoimentos|/contato`, botão "Voltar ao início"), mantendo header, identidade e footer. Testes: `src/lib/__tests__/site-nav-menu.test.ts`.
