## CRM Nexora

Nova área completa de CRM integrada à Nexora, com clientes, projetos, financeiro, histórico, kanban e integrações com Agenda e Assistente.

### 1. Banco de dados (Lovable Cloud)

Novas tabelas em `public`, todas com RLS por `user_id = auth.uid()`:

- **crm_clients** — `id, user_id, full_name, company, phone, whatsapp, email, city, notes, status` (lead/negociacao/projeto_iniciado/cliente_ativo/finalizado), `avatar_url, last_activity_at, created_at, updated_at`
- **crm_projects** — `id, user_id, client_id, name, description, start_date, due_date, amount, status` (planejamento/em_andamento/aguardando_cliente/concluido/cancelado), `progress, created_at, updated_at`
- **crm_payments** — `id, user_id, client_id, project_id, amount_total, amount_paid, payment_method, payment_date, status` (pago/parcial/pendente/atrasado), `notes, created_at, updated_at`
- **crm_activities** — `id, user_id, client_id, project_id, type, title, description, created_at` (timeline automática)

Triggers:
- `updated_at` automático em todas as tabelas
- Atualizar `crm_clients.last_activity_at` quando houver mudança em projetos/pagamentos/atividades
- Inserir registro em `crm_activities` em criação/alteração relevante (cliente criado, projeto criado/atualizado, pagamento registrado, status alterado)
- Quando `crm_projects.due_date` for definida, criar/atualizar appointment em `appointments` (categoria `crm`) com o prazo

### 2. Server functions (`src/lib/crm.functions.ts`)

Todas com `requireSupabaseAuth`:
- `listClients({ search?, status?, sort? })`, `getClient({ id })`, `upsertClient(data)`, `deleteClient({ id })`
- `listProjects({ clientId? })`, `upsertProject(data)`, `deleteProject({ id })`
- `listPayments({ clientId? })`, `upsertPayment(data)`, `deletePayment({ id })`
- `listActivities({ clientId })`
- `crmDashboardSummary()` — totais para os cards
- `globalSearch({ q })` — busca em clientes/projetos
- `updateClientStatus({ id, status })` — usado pelo Kanban

### 3. Rotas (TanStack)

Sob `src/routes/_authenticated/crm/`:
- `crm.tsx` — layout com `<Outlet/>` + sub-nav (Dashboard, Clientes, Kanban)
- `crm.index.tsx` — dashboard com cards de resumo
- `crm.clientes.tsx` — lista + modal "Novo Cliente" + busca/filtros
- `crm.kanban.tsx` — board drag & drop por status
- `crm.cliente.$id.tsx` — perfil completo: dados, projetos, financeiro, timeline

### 4. UI/UX

- Tema dark premium consistente com o resto da Nexora
- Cards do dashboard com gradientes e ícones lucide
- Tabela de clientes com shadcn `Table`, busca instantânea, filtros por status
- Modal de criação/edição com shadcn `Dialog` + `react-hook-form` + zod
- Kanban com `@dnd-kit/core` (já leve), colunas coloridas por status
- Timeline vertical estilizada para histórico
- Estados vazios amigáveis com CTA

### 5. Menu lateral

Adicionar item "CRM Nexora" em `src/components/app-sidebar.tsx` com ícone `Users` (ou `Contact2`), apontando para `/crm`.

### 6. Integrações

- **Agenda**: trigger no banco insere/atualiza `appointments` quando `due_date` muda
- **Assistente Nexora**: estender `src/lib/assistant.functions.ts` para incluir contexto CRM (clientes sem atividade > 14 dias, pagamentos pendentes/atrasados, projetos com prazo próximo). Apenas dados reais do usuário.

### 7. Segurança

- RLS em todas as tabelas: `auth.uid() = user_id`
- GRANTs corretos para `authenticated` e `service_role`
- Sem grants para `anon`
- Validação zod em todos os inputs das server functions

### Técnico

```text
src/
├── routes/_authenticated/crm/
│   ├── route.tsx          (layout + sub-nav)
│   ├── index.tsx          (dashboard)
│   ├── clientes.tsx       (lista)
│   ├── kanban.tsx         (board)
│   └── cliente.$id.tsx    (perfil)
├── lib/crm.functions.ts
├── components/crm/
│   ├── client-form-dialog.tsx
│   ├── project-form-dialog.tsx
│   ├── payment-form-dialog.tsx
│   ├── client-kanban.tsx
│   ├── activity-timeline.tsx
│   └── crm-stat-card.tsx
```

Dependência nova: `@dnd-kit/core` + `@dnd-kit/sortable` para o Kanban.

Implementação em ordem: migração SQL → server functions → rotas/UI → integração agenda → integração assistente → item do sidebar.