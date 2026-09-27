# Integrar Aulas ao Assistente

## Alterações
- Remover “Aulas” do menu principal.
- Adicionar “Aulas” à navegação interna do Assistente, junto de Conversas, Tarefas, Automações, Memória e Atividade.
- Reutilizar integralmente o ambiente de aulas existente, sem duplicar lógica, dados ou fluxos.
- Manter o endereço antigo de Aulas funcionando para compatibilidade.

## Validação
- Confirmar que Aulas abre dentro do Assistente em celular e computador.
- Confirmar que planos, aulas, exercícios, revisões e histórico continuam funcionando.
- Verificar a compilação e a tela real após a mudança.

## Detalhes técnicos
- Extrair a interface atual de Aulas para um componente compartilhado.
- Renderizar esse componente tanto na área interna do Assistente quanto na rota legada.
