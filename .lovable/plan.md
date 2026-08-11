# Plano: Materialização do TaskFlow (APPLICATION Intent)

O objetivo é entregar o aplicativo **TaskFlow** funcional e full-stack, respeitando o bloqueio arquitetural de intenção `APPLICATION` para evitar qualquer conversão para SaaS ou Website.

## Ações Realizadas
- Criado schema do banco de dados (tabela `tasks`) com RLS e políticas de segurança por `user_id`.
- Mapeada a infraestrutura do pipeline para garantir o bypass do `SaasDiscoveryWizard`.

## Próximos Passos (Atômicos)

### 1. Configuração de Rota e Layout
- Manter `src/routes/index.tsx` como entrada limpa ou redirecionar para `/dashboard`.
- Criar rotas autenticadas sob `src/routes/_authenticated/`:
  - `_authenticated/dashboard.tsx`: Visão geral das tarefas.
  - `_authenticated/tasks/index.tsx`: Lista principal com filtros e busca.
  - `_authenticated/tasks/new.tsx`: Formulário de criação.
  - `_authenticated/tasks/$taskId.tsx`: Detalhes e edição.
  - `_authenticated/profile.tsx`: Configurações básicas e logout.

### 2. Backend (Server Functions)
- Criar `src/lib/tasks.functions.ts` para operações CRUD:
  - `getTasks`: Busca tarefas do usuário logado (filtro por status/prioridade).
  - `getTaskStats`: Calcula métricas para o dashboard.
  - `createTask`: Validação com Zod e insert no banco.
  - `updateTask`: Edição e alteração de status/prioridade.
  - `deleteTask`: Exclusão física das tarefas.

### 3. Frontend & UI
- Desenvolver interface minimalista e responsiva (Mobile-first).
- Implementar estados de:
  - **Loading**: Skeletons durante o fetch.
  - **Empty State**: Ilustração amigável quando não houver tarefas.
  - **Feedback**: Toasts de sucesso/erro.

### 4. Garantia de Qualidade (APPLICATION Lock)
- Validar via `project-quality-gate` que o projeto permanece como `application`.
- Verificar se cada usuário acessa apenas seus próprios dados via RLS.

## Detalhes Técnicos
- **Stack**: TanStack Start v1, React 19, Tailwind v4, Supabase (PostgreSQL + RLS).
- **Segurança**: Autenticação nativa protegida por middleware no servidor e no roteador.
- **Isolamento**: Filtro obrigatório de `auth.uid() = user_id` em todas as queries de escrita e leitura.
