---
name: Conteúdo Nativo por Seção
description: O motor nativo escreve também o conteúdo interno de cada seção (cartões, passos, dúvidas, equipe, preços), sem IA externa e sem placeholders.
type: feature
---
`src/lib/nexora-engine/section-items.ts` (`buildSectionItems`) escreve os ITENS de cada seção a partir do briefing: serviços com descrição e preço reais, diferenciais, passos do processo, dúvidas, equipe, valores, `intro`, `story`, `ctaTitle` e `ctaLead`.

`SiteContext.sectionItems` leva esse conteúdo ao `website-semantic-fallback.server.ts`, onde `vocabOf` faz os itens nativos vencerem o vocabulário de nicho.

Sem fato informado, a seção não é publicada: equipe, valores e localização retornam vazio em vez de "Profissional 1", "Valores sob consulta" ou "Informe o endereço". Contato sem canal informado recebe copy real, nunca instrução ao dono do site.

`extractBusinessName` em `briefing.ts` reconhece qualquer tipo de negócio ("para a padaria Casa do Sabor") e nome próprio direto após artigo.

Testes: `src/lib/nexora-engine/__tests__/section-items.test.ts`.
