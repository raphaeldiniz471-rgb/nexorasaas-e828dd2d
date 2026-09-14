# Organização visual profissional dos sites gerados

## Objetivo
Corrigir o motor para que cada site nasça com leitura confortável, hierarquia clara, ritmo contínuo e relação natural entre textos e imagens no computador e no celular, sem depender de ajustes manuais por site.

## Diagnóstico do vídeo
- O conteúdo usa faixas estreitas demais e deixa grandes áreas vazias.
- Títulos, parágrafos, listas e imagens parecem blocos isolados, sem continuidade visual.
- Algumas imagens ficam pequenas ou afastadas do texto que deveriam apoiar.
- Regras globais concorrentes forçam coluna única, largura total ou imagem de ponta a ponta mesmo quando isso não favorece a seção.
- A adaptação atual considera principalmente o tipo da seção, mas pouco a quantidade de texto, itens e imagens disponíveis.

## Alterações
- Criar uma política central de composição com trilhos de leitura, largura de texto, ritmo vertical e proporção de mídia coerentes para desktop, tablet e celular.
- Fazer a organização considerar o conteúdo real de cada seção: quantidade de itens, presença de imagem, tamanho do texto e papel da seção na jornada.
- No computador, equilibrar texto e mídia, limitar linhas longas, evitar colunas excessivamente estreitas e eliminar vazios sem propósito.
- No celular, preservar uma única sequência natural, com texto antes da mídia relacionada, margens confortáveis, imagens proporcionais e cards realmente legíveis.
- Remover conflitos entre as camadas atuais de organização e manter uma única autoridade final aplicada igualmente ao gerador principal, caminho alternativo, preview e publicação.
- Evoluir o validador para detectar sinais reais de má organização: conteúdo espremido, excesso de vazio, mídia desconectada, largura de leitura inadequada e hierarquia inconsistente.
- Incrementar a versão da organização para atualizar automaticamente sites já gerados sem alterar o conteúdo deles.

## Verificação
- Adicionar regressões para seções com e sem imagem, textos curtos e longos, listas, serviços, equipe, galeria, contato e CTA.
- Confirmar no BLACK CROWN que desktop e celular mantêm leitura confortável, ritmo contínuo e imagens integradas.
- Verificar visualmente as prévias em computador e celular, incluindo larguras intermediárias.
- Executar os testes direcionados e confirmar a compilação sem erros.