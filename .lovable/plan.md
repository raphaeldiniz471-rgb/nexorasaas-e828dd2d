# Plano: largura total real no celular

## Objetivo
Corrigir o organizador dos sites para que benefícios, passos, localização/horários e imagens usem toda a largura disponível no celular, sem nascer deslocados para a direita.

## Alterações
- Reforçar a regra mobile comum aos sites gerados, anulando larguras, recuos, alinhamentos e colunas herdadas nos blocos afetados.
- Reconhecer também seções de benefícios e processo para aplicar organização específica.
- Transformar cards quadrados em faixas retangulares horizontais, com menos quebras de texto.
- Fazer passos ocuparem toda a largura, com número e conteúdo organizados horizontalmente quando couber.
- Fixar “Onde estamos e horários” à esquerda, permitindo o título em duas linhas naturais.
- Limitar a fragmentação visual de endereço e horários, usando linhas longas e largura completa.
- Fazer a imagem inferior ocupar toda a área como retângulo horizontal.
- Replicar as mesmas garantias no novo motor, evitando diferenças entre caminhos de geração.

## Verificação
- Adicionar testes para benefícios, processo, localização e mídia inferior em celular.
- Rodar os testes direcionados e confirmar a compilação da prévia.
