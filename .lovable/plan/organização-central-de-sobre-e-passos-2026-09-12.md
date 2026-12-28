# Organização central de “Sobre” e “Passos”

## Objetivo
Atualizar automaticamente o motor para que os sites novos e antigos reapliquem a organização pedida, sem alterar o conteúdo.

## Alterações
- Na área “Sobre o negócio”, aumentar a legibilidade do texto e manter uma imagem editorial à direita em telas largas.
- No celular, preservar texto e imagem sem estreitamento ou deslocamento lateral.
- Na área de passos, criar uma coluna vertical central, mais larga, com itens de cima para baixo e texto aproveitando melhor a largura.
- Aplicar as mesmas regras no organizador comum e no código gerado pelo motor nativo.
- Elevar a versão de organização para invalidar a regra antiga e atualizar automaticamente as prévias.

## Verificação
- Adicionar testes específicos para “Sobre” e “Passos”.
- Executar os testes direcionados e conferir a prévia em celular e computador.
- Corrigir as duas proteções críticas obrigatórias de cobrança e limite de uso, impedindo alterações diretas pelo navegador.

## Detalhes técnicos
- Usar os marcadores semânticos `about` e `process`, sem depender da posição da seção.
- Manter a imagem de “Sobre” em uma composição texto/imagem no desktop e empilhada no mobile.
- Restringir a largura máxima dos passos, centralizar o conjunto e manter cada item horizontal por dentro.
