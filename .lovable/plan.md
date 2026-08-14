# Plano: NEXORA — CREATIVE STRUCTURAL SOVEREIGNTY V7

Este plano implementa a **Soberania Estrutural Criativa**, garantindo que as intenções e restrições explícitas do usuário (ex: "não use cards") tenham autoridade máxima sobre os padrões internos do `ui-intent-composer.server.ts`.

## 1. Núcleo de Restrições Criativas
- Criar `src/lib/creative-constraints.ts` para definir a estrutura `CreativeConstraints` e o `CreativeConstraintValidator`.
- Implementar extração de "intenções negativas" do prompt original.
- Definir famílias de equivalência semântica (ex: `CARD_FAMILY` inclui `feature-card`, `benefit-card`, etc.).

## 2. Reestruturação do UI Intent Composer (V7)
- Modificar `src/lib/ui-intent-composer.server.ts` para aceitar e respeitar `CreativeConstraints`.
- Substituir pesos fixos e seleções de seções por uma lógica sensível a restrições.
- Implementar o **Alternative Composition Engine**: se cards forem proibidos, o sistema deve sugerir listas editoriais, grids de texto ou layouts divididos automaticamente.
- Adicionar suporte a `structuralFreedom` ("low", "medium", "high", "experimental").

## 3. Integração no Pipeline e Creative Brain
- Atualizar `src/lib/creative-brain.server.ts` para extrair restrições do prompt e passá-las ao Composer.
- Garantir que o `CreativeBlueprint` carregue essas restrições para que o `UI Composer` final as respeite.

## 4. Validação e Enforcement
- Implementar o `Deviation Lock`: se o blueprint final violar uma restrição "HARD" (prohibited), ele deve ser recomposto em vez de apenas alertar.
- Adicionar `TemplateCollisionDetector` para evitar que a estrutura colapse em padrões repetitivos quando o usuário pede algo único.

## Detalhes Técnicos
- **Família de Componentes**: Mapeamento de tipos como `card` -> `[card, feature-card, benefit-card, testimonial-card, pricing-card]`.
- **Diferenciação de Intent**: Distinguir entre "landing tradicional" e "experiência editorial/imagem".
- **Determinismo**: Manter a estabilidade dos resultados para o mesmo prompt através da semente (seed) existente, mas mudando o espaço de busca de componentes baseado em restrições.

## Testes de Sucesso
- Prompt: "Não use cards" -> Verificação de 0 ocorrências de componentes da família CARD.
- Prompt: "Não quero landing tradicional" -> Mudança significativa na ordem e tipo de seções.
- Prompt: "Site editorial minimalista" -> Baixa densidade e foco em tipografia/imagem.
