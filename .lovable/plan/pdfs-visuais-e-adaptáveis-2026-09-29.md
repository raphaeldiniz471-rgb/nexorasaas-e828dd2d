# PDFs visuais e adaptáveis

## Objetivo
Evoluir o gerador atual, sem criar um sistema paralelo, para que cada PDF adote uma estrutura adequada ao pedido, use imagens relevantes com fonte/licença e só inclua mapa mental quando ele for solicitado explicitamente.

## Alterações
- Inverter a regra do mapa mental: pedidos comuns de PDF, apostila, guia, resumo ou material não terão mapa mental; somente frases explícitas como “mapa mental” ativam esse formato.
- Ampliar os tipos editoriais reconhecidos e definir estruturas próprias para apostila, guia, manual, relatório, resumo/revisão, lista/prova/simulado e mapa mental.
- Variar capa, ordem dos blocos, densidade, destaques e recursos visuais conforme o tipo, a matéria e o conteúdo, evitando um molde único repetido.
- Tornar imagens relevantes e licenciadas parte do PDF comum sempre que houver uma fonte adequada, com legenda e atribuição; na ausência de imagem confiável, adaptar a diagramação sem inserir imagem genérica.
- Manter planilhas com sua estrutura tabular própria e o PDF automático já existente.
- Ajustar a edição por chat para permitir adicionar ou remover mapa mental explicitamente.

## Validação
- Criar testes para confirmar que PDFs comuns não recebem mapa mental e pedidos explícitos recebem.
- Testar que tipos diferentes geram planos de páginas diferentes e que imagens alteram a composição sem quebrar o arquivo.
- Executar os testes do sistema de documentos e verificar a compilação do projeto.

## Detalhes técnicos
- Estender o modelo editorial existente com um perfil de composição derivado deterministicamente do pedido.
- Reutilizar `documents/brain`, `documents/orchestrator` e `documents/render`; o gerador antigo de mapa mental fica restrito a pedidos explícitos.
- Preservar pesquisa, créditos, histórico de versões, auditoria, entrega no chat e segurança atuais.
