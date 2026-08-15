# Plano de Evolução: Nexora Design Intelligence Engine

Este plano implementa a fase definitiva de inteligência de design da Nexora, transformando o AI Builder em um sistema capaz de interpretar o "Business Design DNA" para gerar sites com qualidade de agência premium, eliminando a aparência de templates genéricos.

## Objetivos
- Implementar o **Business Design DNA** como a nova base de inteligência.
- Criar o **Design Strategy Engine** para decisões estéticas contextuais.
- Dinamizar a arquitetura visual e o ritmo das páginas.
- Refinar a geração de copy e ativos visuais baseados em posicionamento real.
- Garantir 100% de compatibilidade com projetos e editores existentes.

## Etapas de Implementação

### 1. Evolução do Master Document (Business DNA)
- Expandir a tipagem do `MasterDocument` em `src/lib/master-document.server.ts` para incluir campos de estratégia (posicionamento, desejos, objeções, nível de sofisticação).
- Atualizar o `buildMasterDocumentFromAnswers` para mapear essas novas inteligências.

### 2. Design Strategy Engine (Arquitetura)
- Evoluir `src/lib/design-architecture-engine.ts` com novos tokens de densidade visual, hierarquia e estilos de componentes (hero editorial, split, centrado).
- Refinar o motor de decisão `decideArchitecture` para ser mais sensível ao Business DNA (ex: ticket médio alto -> luxo/boutique).

### 3. UI Intent & Copy Strategy
- Refatorar `src/lib/ui-intent-composer.server.ts` para gerar headlines focadas em benefícios específicos e CTAs contextuais por nicho.
- Implementar o sistema de "Arquitetura Visual Dinâmica" que escolhe a ordem das seções baseada no estágio de consciência do público.

### 4. Design System Automático & Componentes
- Em `src/lib/creative-brain.server.ts`, integrar o novo `Design Strategy` ao pipeline de geração do `CreativeBlueprint`.
- Garantir que cores, tipografia e espaçamentos sejam derivados deterministicamente da personalidade da marca.

### 5. Quality Gate & Auditoria Visual
- Reforçar `src/lib/project-quality-gate.server.ts` com o gate **V29 (PREMIUM_VISUAL_QUALITY)**.
- Impedir copy genérica e imagens incoerentes através de validação semântica rigorosa.

## Detalhes Técnicos
- **Backwards Compatibility**: Todos os novos campos do `MasterDocument` serão opcionais com fallbacks inteligentes para não quebrar projetos antigos.
- **Rhythmic Spacing**: Implementação de tokens de espaçamento dinâmico via `sectionGap` variando conforme o `arch.rhythm`.
- **Niche Isolation**: Hardening da `NICHE_BLOCKLIST` em `src/lib/site-image-search.server.ts` para evitar contaminação visual entre nichos (ex: evitar "salão de beleza" em "barbearia").

## Verificação
1. Teste de materialização de 3 nichos distintos (SaaS Tech, Barbearia Premium, Clínica Médica).
2. Validação de RLS e persistência do novo Master Document.
3. Auditoria de build e imports TS.
