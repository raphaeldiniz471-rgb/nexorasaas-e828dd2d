# Organização visual de “Sobre” e “Passos”

## Objetivo
Atualizar o motor para que “Sobre” tenha uma imagem real do nicho, os passos sejam maiores e mais largos, e as áreas sejam separadas naturalmente, sem linhas horizontais.

## Alterações
- Reservar uma imagem contextual do acervo do projeto para a seção “Sobre”, inclusive quando essa área vier sem mídia.
- Manter a imagem à direita do texto em telas largas e abaixo do texto no celular.
- Ampliar títulos, descrições, números e largura útil dos passos, preservando uma fileira vertical central.
- Remover as linhas divisórias entre seções no caminho principal e no caminho de segurança.
- Elevar a versão de organização para atualizar automaticamente sites já existentes.

## Detalhes técnicos
- Priorizar `about` na distribuição de imagens editoriais, sem reutilizar imagens removidas de áreas proibidas.
- Neutralizar `border-top` entre seções nos dois renderizadores.
- Aplicar a mesma geometria e tipografia no organizador comum e no gerador nativo.
- Preservar cores, conteúdo, ordem e demais áreas do site.

## Verificação
- Testar que “Sobre” recebe mídia contextual e mantém a composição texto/imagem.
- Testar passos largos, tipografia ampliada e ausência de divisórias.
- Executar os testes direcionados e confirmar a compilação da prévia.
