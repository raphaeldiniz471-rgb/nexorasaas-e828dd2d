# Plano de Restauração V28 — Nexora AI Builder

Este plano visa restaurar as funcionalidades críticas da versão V28 (BLIND HUMAN REALITY) mantendo a integridade do sistema e a estabilidade visual.

## Ações imediatas

- **Restauração de Lógica V28**: Garantir que o `project-quality-gate.server.ts` utilize as auditorias de contaminação e integridade de runtime (B6.1, B6.2, B6.3).
- **Consistência de Estado**: Manter o `Version-Aware Reconciliation` no `edit-orchestrator-brain.server.ts` e `system-render-engine.tsx` para evitar race conditions.
- **DNA de Negócio**: Preservar a soberania do Documento Mestre sobre a geração de UI no `ui-composer.server.ts` e `saas-pipeline.server.ts`.
- **Limpeza de Artefatos**: Garantir a execução do script de auditoria para remover arquivos `.js` que sombreiam o código fonte `.ts`.

## Detalhes técnicos

- A versão V28 é definida pela **Blind Human Reality Certification**, que exige que a inteligência do sistema prevaleça sobre templates genéricos.
- O rollback solicitado pelo usuário é estritamente funcional (restaurar o que foi revertido acidentalmente), sem alterar o design atual.
- A sincronização atômica (`Revision Lock`) será mantida para garantir que o Preview reflita o estado real do banco de dados sem delays artificiais.

## Verificação

- Auditoria forense do runtime para confirmar a ausência de shadow artifacts.
- Teste de mutação para validar a consistência entre Realtime e State.
- Validação do Quality Gate para assegurar que a classificação de intent (SaaS vs Application) está sendo respeitada.
