# Plano de Implementação: NEXORA — SMART CLARIFICATION ENGINE V1

Evolução do `Chat Edit Engine` para eliminar adivinhações e implementar um sistema de esclarecimento contextual inteligente quando pedidos de edição forem ambíguos.

## Objetivos
- **Precisão Determinística**: Mudar de "IA adivinha" para "Perguntar → Resposta → Execução".
- **Contexto do Projeto**: Gerar perguntas e opções baseadas na estrutura real (páginas, componentes, design).
- **Fluidez**: Micro-interações no chat em vez de formulários complexos.

## Ações Técnicas

### 1. Extensão do Contrato de Edição
- Modificar `actionSchema` em `src/lib/edit-orchestrator-brain.functions.ts` para suportar um novo tipo de saída: `ClarificationRequest`.
- Adicionar estado de `confidence` e metadados de parâmetros ausentes.

### 2. Implementação do Motor de Esclarecimento
- Criar `src/lib/smart-clarification-engine.server.ts`:
    - `detectAmbiguity(intent, params)`: Avalia se os parâmetros mínimos para segurança foram fornecidos.
    - `generateContextualOptions(projectId, intent)`: Extrai do snapshot do projeto alvos (botões, seções, cores) para oferecer como opções.
    - `mergeClarification(originalIntent, userResponse)`: Reconstrói a intenção final após a resposta.

### 3. Ajuste do Edit Orchestrator Brain
- Atualizar o `planActions` para:
    - Retornar status `clarification_needed` em vez de ações vazias ou adivinhadas.
    - Reduzir a agressividade do `FALLBACK_INTELIGENTE` quando a confiança for baixa.
    - Incluir o histórico da clarificação no prompt do LLM.

### 4. Integração na Interface (UI do Chat)
- Modificar o componente de chat (provavelmente `src/components/ai-builder.tsx` ou similar) para renderizar as opções de clarificação como chips clicáveis.
- Garantir que a seleção dispare o fluxo de conclusão da tarefa original.

### 5. Persistência e Validação
- Garantir que a execução pós-clarificação siga o pipeline: `RESOLVE_TARGET` → `EXECUTE` → `VALIDATE` → `PERSIST`.

## Detalhes para o Usuário
O sistema deixará de tentar "adivinhar" o que você quer quando o pedido for vago (ex: "mude a cor"). Em vez de mudar algo aleatório, ele perguntará "Onde?" e oferecerá opções reais do seu projeto. Após sua escolha, ele executará a mudança exata.
