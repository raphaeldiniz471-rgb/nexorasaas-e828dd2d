
# Hub de Conectores Nexora

Transformar a aba "Conectores" (hoje `Configuracoes` embutida no Criador) em um Hub completo de integrações, com catálogo expandido Free/Pro, biblioteca de chaves reutilizáveis, teste de conexão e logs.

## Escopo desta entrega (Fase 1 — funcional)

O catálogo completo (Free + Pro) é grande. Para não inflar custo nem quebrar o app, entrego em fases. **Fase 1** cobre toda a base funcional e a UI definitiva — fases seguintes só adicionam mais providers ao catálogo (são dados, não código novo).

### 1. Novo módulo `ConnectorsHub`
Arquivo: `src/components/ai-builder/connectors-hub.tsx`
Substitui o `Configuracoes` na rota interna "Conectores" do Criador.

Layout:
- Header com busca + filtro por categoria + toggle Free/Pro/Todos
- Sidebar de categorias (Banco, Auth, Hospedagem, Formulários, Comunicação, IA, Analytics, Pagamentos, Cloud, Storage, Automação, Marketing, CMS, Git, APIs, Mapas, SMS, OCR)
- Grid de cards (ícone, nome, tag Free/Pro, status: Conectado / Disponível / Bloqueado)
- Drawer lateral ao clicar: campos do provider, botão **Testar conexão**, botão **Salvar**, log das últimas tentativas

### 2. Catálogo central
Arquivo: `src/lib/connectors-catalog.ts`
Array tipado com TODOS os providers do prompt (Free + Pro), cada um com:
`{ id, name, category, plan: 'free'|'pro', icon, fields: [{key,label,secret?,placeholder?}], testEndpoint? }`

### 3. Biblioteca de Chaves API (Premium-base, liberada Free)
Tabela `user_api_keys`:
- `id, user_id, provider, label, fields jsonb (criptografado), last_tested_at, status, created_at`
- RLS por `auth.uid()`, GRANTs para `authenticated` + `service_role`
- Server fns: `listUserApiKeys`, `saveUserApiKey`, `deleteUserApiKey`, `testUserApiKey`
- Reutilização: ao criar projeto, usuário escolhe chaves já salvas em vez de redigitar

### 4. Teste de conexão em tempo real
Server fn `testConnector({provider, fields})` com handlers por provider (HTTP probe seguro). Retorna `{ok, latency, error?}`. UI mostra badge verde/vermelho.

### 5. Logs de integração
Tabela `connector_logs (id, user_id, provider, action, status, message, created_at)` + viewer no drawer.

### 6. Gate Free/Pro
Lê `profiles.plan`. Providers `pro` aparecem com cadeado e CTA "Fazer upgrade" para usuários Free.

## Fases seguintes (não nesta entrega)
- **Fase 2**: handlers de teste reais por provider (hoje genérico HTTP); webhooks de reconexão automática.
- **Fase 3**: Marketplace de Conectores (publicação por terceiros) + Conectores gerados por IA.
- **Fase 4**: Templates de integração por tipo de site (e-commerce, SaaS, blog…).
- **Fase 5**: Monitoramento de saúde (cron + alertas) e import/export de configs.

## Detalhes técnicos
- Banco: 2 migrations (`user_api_keys`, `connector_logs`) com GRANTs e RLS.
- Server fns em `src/lib/connectors.functions.ts` usando `requireSupabaseAuth`.
- Catálogo é puro data — adicionar providers nas fases seguintes é só editar `connectors-catalog.ts`.
- Reutiliza componentes shadcn já no projeto (Dialog, Drawer, Input, Badge, Tabs).
- Remove `IntegrationsDialog.tsx` legado (substituído pelo Hub).
- A rota interna "Conectores" no `ai-builder.tsx` passa a renderizar `<ConnectorsHub />` em vez de `<Configuracoes />`.

## Custo / impacto
- ~5 arquivos novos, 2 migrations, 1 edição em `ai-builder.tsx`.
- Sem mexer no gerador de sites, design engine, preview, ou auth.

Confirma para eu executar a Fase 1?
