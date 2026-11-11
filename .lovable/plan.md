# Elevar o acabamento visual dos apps (motor nativo)

## Objetivo
A IA define a identidade (cores, nome, fotos). O motor nativo define a qualidade visual (estrutura, ritmo, acabamento). Elevar o motor para que toda identidade da IA resulte em app bonito.

## O que muda
1. Escala tipográfica por nicho (títulos fortes, hierarquia clara).
2. Ritmo de espaçamento único (4/8/12/16/24/32) aplicado a todas as telas.
3. Cards com variações reais: foto grande, foto lateral, sem foto com ícone de destaque.
4. Capa sempre com imagem: foto da IA ou fundo por nicho do acervo, nunca gradiente vazio.
5. Microinterações: toque com escala, transição entre abas, entrada suave de listas.
6. Estados vazios ilustrados e com ação clara.

## Detalhes técnicos
- Arquivo: `src/lib/nexora-engine-v2/chameleon.ts` (CSS e marcação), reutilizando `visualDna()` e tokens da paleta.
- Sem nova chamada de IA; tempo total mantido.
- Testes atuais devem continuar passando; adicionar teste: capa nunca sai sem imagem.
