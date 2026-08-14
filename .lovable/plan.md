# Plano: Nexora Intent Sovereignty & Hierarchical Target Resolution

Este plano implementa uma evolução estrutural no `Nexora Edit Orchestrator Brain` para garantir que as intenções do usuário sejam resolvidas de forma determinística, eliminando falhas de "sem alterações executáveis" quando alvos não são explícitos.

## Mudanças

### Backend (Orquestrador)

- **Hierarquia de Resolução de Alvo**: Refatorar `src/lib/edit-orchestrator-brain.server.ts` para implementar a resolução hierárquica (ID explícito > ID referenciável > Semântica > Seção > Grupo > Global).
- **Mapeamento de Propriedades**: Garantir suporte determinístico para `background`, `color`, `border`, `typography`, `spacing`, `radius`, etc.
- **Contexto Conversacional**: Melhorar a resolução de referências anafóricas (ex: "deixe *eles* azuis") usando o histórico de edição.
- **Geração de Edit Plan**: Introduzir uma estrutura interna de `EditPlan` com metadados de `targetType`, `scope` e `confidence` antes da mutação.

### Clarification Engine

- **Refinamento de Opções**: Atualizar `src/lib/smart-clarification-engine.server.ts` para gerar opções baseadas na estrutura REAL e atual do projeto, evitando sugestões inexistentes.
- **Supressão de Perguntas**: Garantir que o motor não pergunte quando a intenção já está suficientemente clara.

### Qualidade e Testes

- **Suite de Testes de Intenção**: Implementar `src/lib/intent-sovereignty-tests.ts` cobrindo os 10 cenários obrigatórios (Botões, Cabeçalho, Seção, Global, Ambiguidade, Contexto, etc).
- **Validação de Build**: Garantir que as mudanças respeitem `RUNTIME_SECURE_V2` e `REVISION LOCK`.

## Detalhes Técnicos

- Utilização do `nexoraCore.plan` com sistema de prompt reforçado para determinismo.
- Invalidação de cache via `invalidateBusinessRuntime` mantida como trigger pós-confirmação.
- Sem introdução de novos mecanismos de persistência ou sincronização.
- Foco em `User Intent > AI Assumption`.
