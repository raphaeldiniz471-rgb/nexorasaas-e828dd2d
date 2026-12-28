---
name: Visual Architecture Engine V42
description: Camada de raciocínio de arquitetura visual (PAGE_ARCHITECTURE) que planeja organização, propósito de seção, ritmo, mídia, CTA e responsividade antes da geração de componentes.
type: feature
---
Módulo: `src/lib/visual-architecture/`.

Cadeia: PROMPT → interpretação/negócio/público/objetivo → **buildPageArchitecture** → seções com propósito → ritmo → validação/reparo local → `architectureDirective` (anexada à diretiva canônica em `visual-intent/index.ts`) → renderer.

Regras:
- Referências de alta qualidade viram PRINCÍPIOS (`principles.ts`), nunca template: proibido copiar texto, marca, logo, imagem, números, cores ou composição pixel-perfect. Campo `referenceInfluence`: none|subtle|moderate|strong.
- Cada seção carrega sectionType, purpose, businessGoal, contentRole, visualRole, priority, density, recommendedLayout, recommendedMedia, ctaRelevance, mobileBehavior, rhythm, explicit, why.
- Narrativas por nicho (`niche-narratives.ts`) são POSSIBILIDADES ordenadas por lógica comercial (restaurante, clínica, barbearia, salão, petshop, açaiteria, mercadinho, academia, SaaS, advocacia, imobiliária, fotógrafo, hotel, dentista, oficina, e-commerce) + CTA por objetivo.
- Ritmo vertical (`rhythm.ts`): nunca 3 blocos de cards seguidos, nunca a mesma grade em seções consecutivas.
- Validação (`validator.ts`) roda ANTES da renderização; falha crítica dispara recomposição LOCAL (até 3 tentativas), sem custo de IA.
- Prioridade absoluta: pedido explícito do usuário nunca é removido por estética/densidade; validação restaura requisito perdido.
- Determinístico por seed (sem aleatoriedade); mesmo nicho pode ter arquiteturas diferentes.

Testes: `src/lib/visual-architecture/__tests__/visual-architecture.test.ts` (26/26). Suíte total 649/649.

Atualização (2026-09-05): hero com fundo cinematográfico (data-nx-hero-bg) também nasce com imagem editorial ao lado do título (figure data-nx-hero-media, lado direito; empilha no mobile). Em organizeSiteHtml, heroImage é sempre escolhido (uniqueEditorialTags[0] ?? complement) e a primeira seção recebe data-nx-hero-bg + figure.
