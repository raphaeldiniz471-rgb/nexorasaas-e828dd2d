# Plan: NEXORA — APPLICATION PURE MATERIALIZATION & SAAS CONTAMINATION ELIMINATION

Este plano estabelece o isolamento total do pipeline `APPLICATION`, eliminando qualquer contaminação de blueprints SaaS (Marketing, CRM, Billing) e garantindo que a materialização seja derivada exclusivamente da especificação técnica limpa.

## User Review Required

> [!IMPORTANT]
> A materialização de `APPLICATION` será 100% técnica. Páginas de Marketing (Home/Landing), Planos de Preços e dashboards de CRM serão removidos de projetos classificados como "Aplicativo".

## Proposed Changes

### 1. Hardening do Dispatcher e Router
- Reforçar o `resolveProjectType` para garantir que o intent `application` seja imutável uma vez definido.
- Garantir que o `dispatchProjectPipeline` nunca caia no branch de SaaS quando o intent for `application`.

### 2. Purificação do Application Engine
- Desacoplar totalmente o `runApplicationPipeline` do `runSaasPipeline`.
- Remover a "composição core" que hoje importa o pipeline SaaS e acaba injetando artefatos contaminados.
- Implementar um `UiComposer` simplificado e exclusivo para `APPLICATION` que renderiza apenas as entidades definidas na `ApplicationSpecification`.

### 3. Eliminação de Contaminação de Blueprints
- Criar o `ProjectContextContaminationAuditor` para detectar e remover seções/entidades SaaS de specs de aplicativos.
- Atualizar o `runSaasPipeline` com skip gates explícitos para agentes de Marketing, Niche Knowledge e Business Reasoning quando o intent for `application`.

### 4. Quality Gate Isolation (Hardening Phase 10)
- Integrar a nova auditoria de contaminação no `evaluateProjectQualityGate`.
- Garantir que a falha `SAAS_CONTAMINATION_DETECTED` seja bloqueante para `APPLICATION`.

## Technical Details

### Arquivos afetados:
- `src/lib/project-type-router.server.ts`: Hardening do intent lock.
- `src/lib/application-engine.server.ts`: Remoção do `import { runSaasPipeline }` e implementação de composição pura.
- `src/lib/saas-pipeline.server.ts`: Injeção de skip gates baseados em `intent === 'application'`.
- `src/lib/project-context-contamination-auditor.server.ts` (NOVO): Auditor de isolamento de contexto.
- `src/lib/project-quality-gate.server.ts`: Inclusão do auditor de contaminação.

### Lógica do Auditor de Contaminação:
```typescript
const SAAS_CONTAMINATION_TOKENS = ['pricing', 'subscription', 'marketing', 'crm_', 'tenant_id', 'plan_id'];
// Varre a spec em busca de tokens SaaS em projetos de tipo Application.
```

## Verificação
1. Criar um projeto "TaskFlow" com prompt "aplicativo de tarefas".
2. Verificar no manifest gerado a ausência total de chaves como `landing`, `marketing`, `pricing`.
3. Validar se o `QualityGate` aprova a entrega sem erros de "SaaS incompleto" (já que é um App).
