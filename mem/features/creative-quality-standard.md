---
name: Creative Quality Standard (4K)
description: Padrão de qualidade treinado do Criador de Criativos com referências reais 4K/QHD (2 vídeos + 1 foto) do dono.
type: feature
---
Tabela `public.nexora_creative_quality_standard` (scope `creative_studio`) guarda as referências
de qualidade enviadas pelo dono, armazenadas em `nexora-creatives/_quality-standard/`:
- ref-cinematic-nature-4k.mp4 (2560x1440, 30fps) — realismo natural, luz golden hour, parallax estável.
- ref-cinematic-abstract-4k.mp4 (2560x1440, 30fps) — PBR metálico, dolly infinito, monocromático de luxo.
- ref-hyperreal-landscape.jpg (1920px+) — fotorrealismo DSLR, luz difusa natural.

`src/lib/creative-quality-standard.server.ts` carrega (cache 5min) e compila os tokens
(realism/motion/lighting/color/forbidden) em uma diretiva injetada nos prompts de
`renderImage` e `createVideoJob` em `src/lib/nexora-render-engine.server.ts`.

Regra: referências definem o TETO de qualidade — nunca são copiadas nem expostas ao usuário final.
Exclusivas do Criador de Criativos.
