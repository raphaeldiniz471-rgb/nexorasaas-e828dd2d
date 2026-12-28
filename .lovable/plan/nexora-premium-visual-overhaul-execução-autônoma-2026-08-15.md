# Nexora Premium Visual Overhaul — Execução Autônoma

Este plano detalha a elevação estrutural da qualidade visual da NEXORA, transformando o gerador de templates em um Diretor de Arte autônomo.

## 1. Motores de Inteligência de Design

### Design Architecture Engine
- **Novas Arquiteturas Premium**: Implementar `apple-studio` (foco em produto e hierarquia negativa), `stripe-modern` (precisão técnica e gradientes premium), `linear-pro` (workspace focado em performance), `arc-browser` (transparências e bordas suaves).
- **Refinamento de Tokens**: Ampliar o sistema de `rhythm` (espaçamento dinâmico), `typeScale` (editorial vs display) e `motion` (micro-interações cinematográficas).
- **Personalização Determinística**: Aumentar a variabilidade dos slots visuais para garantir que nenhum projeto pareça um template repetido.

### UI Intent Composer
- **Copy Semântico**: Eliminar headlines genéricas ("Soluções para você"). O copy passará a ser derivado diretamente do Business DNA (ex: "O corte que define seu estilo" em vez de "Serviços de barbearia").
- **CTA Contextual**: Botões dinâmicos baseados no objetivo (Agendar, Comprar, Testar, Consultar).
- **Narrativa Dinâmica**: A ordem das seções será determinada pelo peso do Business DNA, criando um ritmo narrativo intencional.

## 2. Direção de Arte e Mídia

### Visual Relevance Validation (B6.4)
- **Validação de Imagens**: Implementar camada de auditoria que rejeita imagens genéricas ou cross-niche (ex: nada de fotos de escritório em um site de pet shop).
- **Catálogo Expandido**: Ampliar o `NICHE_HINTS` e `NICHE_BLOCKLIST` para garantir precisão absoluta na seleção de mídia.

### UI Composer — Composição Premium
- **Layouts de Hero Variados**: Implementar `split-hero`, `full-bleed`, `asymmetric` e `editorial-focus`. A escolha será baseada no Business DNA.
- **Hierarquia Visual**: Forçar contraste tipográfico e uso inteligente de espaço negativo.
- **Cards e Grids**: Abandonar o padrão "dashboard" em landing pages. Introduzir composições modulares e listas sofisticadas.

## 3. Quality Gates e Auditoria

### Visual Quality Gate (V29)
- **Auditores Stricter**: Adicionar bloqueios para `GENERIC_COPY_DETECTED` e `LOW_VISUAL_HIERARCHY`.
- **Auto-Correção**: O sistema deve regenerar seções que falharem na percepção de valor premium.

## Detalhes Técnicos

- **Arquivos Impactados**:
    - `src/lib/design-architecture-engine.ts`
    - `src/lib/ui-intent-composer.server.ts`
    - `src/lib/creative-brain.server.ts`
    - `src/lib/ui-composer.server.ts`
    - `src/lib/site-image-search.server.ts`
    - `src/lib/project-quality-gate.server.ts`
    - `src/lib/project-saas-landing-visual-auditor.ts`
- **Garantias**: Nenhuma funcionalidade de banco de dados, editor ou Business DNA existente será alterada ou removida.
