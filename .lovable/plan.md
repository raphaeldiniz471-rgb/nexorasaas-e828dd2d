# Assistente Nexora

Copiloto de IA premium que acompanha o usuário dentro da Nexora, analisando dados já existentes (projetos, agenda, transações, pagamentos, páginas). **Sem CRM. Sem integrações externas.** Apenas dados internos + Lovable AI.

## Entregas

### 1. Botão flutuante global (canto inferior **esquerdo**)
- Componente `<NexoraAssistantButton />` montado no layout `_authenticated/route.tsx`.
- Ícone IA futurista (Bot/Sparkles em gradiente), pulse sutil, animação framer-motion.
- Não conflita com botão WhatsApp (direito).

### 2. Painel lateral deslizante (esquerda)
- `Sheet` shadcn `side="left"` — 420px desktop / 380px tablet / 100% mobile.
- Tema dark premium, gradientes, animações suaves.
- Conteúdo:
  - **Saudação personalizada** ("Bom dia, {nome}") baseada em hora + perfil.
  - **Resumo diário** (cards automáticos via query): tarefas hoje, atrasadas, páginas da semana, projetos recentes, tarefas concluídas no mês.
  - **Chat inteligente** com a IA (input + histórico da sessão).
  - **Prioridades / Alertas** em destaque.

### 3. Página dedicada `/assistente`
- Item no sidebar "Assistente Nexora" (ícone Bot, entre IA Nexora e Cursos — ou substituindo IA Nexora? **mantenho ambos**, são complementares).
- Seções: Resumo diário, Prioridades, Próximas entregas (Agenda), Projetos em foco, Centro de Oportunidades, Alertas, Histórico de recomendações, Análise de páginas publicadas.

### 4. Server functions de IA (`src/lib/assistant.functions.ts`)
- `getAssistantContext` — agrega dados do usuário (appointments, projects, transactions, payment_sales, published_sites) em um snapshot.
- `chatWithAssistant` — recebe mensagens UIMessage[] + contexto, chama Lovable AI Gateway (`google/gemini-3-flash-preview`) com system prompt da Nexora, streaming via `toUIMessageStreamResponse`. Endpoint via server route `/api/assistant-chat`.
- `getDailyInsights` — gera resumo estruturado (cards, prioridades, alertas, oportunidades) com `Output.object`.
- `analyzePage` — recebe um `published_sites` row e retorna nota 0-100 + pontos fortes/melhorias.

### 5. Cards contextuais espalhados
- `<AssistantCard variant="dashboard|agenda|payments|pages" />` — busca insight contextual leve (cache 5min) e renderiza card discreto com ícone + texto + CTA opcional "Ver no Assistente".
- Inserir em: `dashboard.tsx`, `agendamentos.tsx`, `pagamentos.tsx`, `projetos.tsx`.

### 6. Modo Copiloto Proativo
- Switch em `/assistente` — salva preferência em `localStorage` (`nexora_copilot_active`).
- Quando ativo, exibe toasts/notificações automáticas a cada N minutos com sugestões da IA (sem spam — debounce + máx 1 por sessão).

## Detalhes técnicos

- **Backend**: TanStack `createServerFn` + 1 server route `/api/assistant-chat` para streaming.
- **AI**: Lovable AI Gateway, modelo `google/gemini-3-flash-preview`, system prompt em PT-BR focado em produtividade.
- **Schema do snapshot** passado para IA: JSON compacto com counts + listas truncadas (últimos 20 de cada).
- **Chat UI**: AI Elements (`conversation`, `message`, `prompt-input`, `shimmer`) — instalar via `bunx ai-elements@latest add ...`.
- **Persistência**: chat é por sessão (não persiste). Histórico de recomendações fica em memória da sessão atual — **sem nova tabela** (mantém escopo enxuto).
- **Sem migrations** necessárias — usa tabelas existentes.

## Arquivos

Criar:
- `src/components/assistant/nexora-assistant-button.tsx`
- `src/components/assistant/nexora-assistant-panel.tsx`
- `src/components/assistant/assistant-chat.tsx`
- `src/components/assistant/assistant-card.tsx`
- `src/components/assistant/daily-summary.tsx`
- `src/lib/assistant.functions.ts`
- `src/lib/assistant-context.server.ts`
- `src/routes/api/assistant-chat.ts`
- `src/routes/_authenticated/assistente.tsx`

Editar:
- `src/routes/_authenticated/route.tsx` (montar botão flutuante)
- `src/components/app-sidebar.tsx` (item "Assistente Nexora")
- `src/routes/_authenticated/dashboard.tsx`, `agendamentos.tsx`, `pagamentos.tsx`, `projetos.tsx` (cards contextuais)

Confirma para eu seguir?
