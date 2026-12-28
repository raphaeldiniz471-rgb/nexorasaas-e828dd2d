# Plano de Ação: NEXORA — CORREÇÃO FORENSE DO APPLICATION COMPLETENESS CONTRACT

Este plano foca em corrigir a causa raiz dos bloqueios de completude em projetos APPLICATION, garantindo que a materialização de Entidades, APIs, Backend e Database seja atômica e coerente.

## 1. Diagnóstico e Reprodução
- Identificar falhas onde entidades (ex: `settings`) são criadas sem páginas CRUD, APIs ou RLS.
- Verificar o `ApplicationSpec` gerado pelo `ApplicationEngine` para garantir que ele contenha todas as intenções (UI, Backend, DB).

## 2. Ajuste Semântico de Entidades (`src/lib/entity-semantics.ts`)
- Refinar a classificação de `CONFIG_ENTITY` (como `settings`) para que o auditor entenda quando um CRUD clássico (tabela/form) não é necessário ou quando deve ser um `settings-form`.

## 3. Fortalecimento do DAG de Materialização (`src/lib/application-engine.server.ts`)
- Garantir que `ApplicationDatabasePolicy`, `buildApplicationBackend` e `buildApplicationUi` derivem estritamente do mesmo `ApplicationSpecification`.
- Sincronizar a criação de Server Functions no Backend com as Entidades definidas.

## 4. Implementação de RLS e Ownership Automático
- Ajustar `ApplicationDatabasePolicy` para injetar automaticamente `user_id` e políticas RLS baseadas no `OwnershipModel` (USER_SCOPED vs GLOBAL).

## 5. Auditoria de Completude (`src/lib/project-completeness-auditor.server.ts`)
- Atualizar `auditProjectCompleteness` para validar o contrato funcional em vez de apenas contar arquivos.
- Reconhecer `settings-form` como implementação válida de CRUD para entidades de configuração.

## 6. Validação e Regressão
- Testar APPLICATIONs de diferentes complexidades.
- Garantir isolamento total: zero contaminação SaaS em APPLICATION.
