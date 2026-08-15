# Plano de Restauração de Design — AI Builder (Versão 14/08 12:06 PM)

O objetivo é restaurar o design visual premium do AI Builder e da Homepage para a versão estável de 14 de agosto, garantindo que todas as funcionalidades da V28 (Blind Human Reality Audit, Materialização N5) permaneçam ativas no backend.

## Ações imediatas

1. **Restauração da Homepage (`src/routes/index.tsx`)**:
   - Substituir o conteúdo atual pelo conteúdo de `src/routes/index.backup.tsx`.
   - Ajustar a rota de `/index/backup` para `/`.

2. **Restauração do AI Builder (`src/routes/_authenticated/ai-builder.tsx`)**:
   - Substituir o conteúdo atual pelo conteúdo de `src/routes/_authenticated/ai-builder.backup.tsx`.
   - Ajustar a rota de `/_authenticated/ai-builder/backup` para `/_authenticated/ai-builder`.
   - Manter as importações e lógica de orquestração da V28 (`orchestrateEdit`, `pipelineRouter`, etc.) que já estão presentes no backup.

3. **Validação de Funcionalidade**:
   - Verificar se o componente `ChatPanel` mantém o design de bolhas arredondadas, fundo roxo escuro (`#050514`) e o botão de preview flutuante.
   - Garantir que a lógica de `requiresDiscoveryInterview` e `classifyProjectIntent` da V28 continue operacional.

## Detalhes Técnicos
- **Homepage**: Reversão para o design de Agency OS com o formulário de lead e botões de agendamento.
- **AI Builder**: Interface mobile-first (mesmo em desktop) com composer de `rounded-[32px]` e mensagens com `rounded-[24px]`.
- **Backend Sovereignty**: A restauração é puramente de UI (apresentação). O motor de execução `src/lib/*` permanece na V28.
