# Plano: Transformação em Nexora SaaS

A mudança é grande (11 áreas + sub-módulos + IA + integração bancária + cursos). Vou entregar em fases para você validar a cada etapa, sem quebrar o que já funciona.

## Fase 1 — Fundação e Layout (entrego primeiro)
- Rebranding completo para **Nexora** (logo textual, cores, tom).
- Novo layout SaaS com **sidebar fixa** (shadcn sidebar) e 11 abas listadas.
- Tema dark premium (refinar tokens em `src/styles.css`).
- **Botão flutuante global** "Agendar Avaliação" → WhatsApp.
- Landing page (`/`) reposicionada como Nexora (hero, features, CTA).
- Remover/arquivar rotas antigas do "gerador de sites" (`/gerador`, `/s/$slug`) do menu — manter arquivos por enquanto para não quebrar links.
- Rotas criadas como shell (placeholders funcionais com layout pronto): Dashboard, Projetos, Finanças, Agendamentos, Mensagens, Portfólio, Relatórios, IA Nexora, Cursos, Perfil, Configurações.
- Todas protegidas sob `_authenticated/`.

## Fase 2 — Dashboard + Finanças (núcleo do produto)
- Dashboard com cards (receita, gastos, lucro, reserva, projetos, cursos, agendamentos) e gráficos (Recharts: receitas vs gastos, evolução mensal).
- Módulo Finanças completo com sub-abas (Dashboard, Receitas, Gastos, Metas, Reserva, Investimentos, Conexões).
- Tabelas Supabase: `transactions`, `financial_goals`, `emergency_reserve`, `bank_connections` (com RLS).
- CRUD manual de receitas/gastos, cálculo de lucro, categorização.
- IA Financeira via Lovable AI Gateway (server fn) — análise de quanto gastar/poupar/investir.
- Tela de Reserva de Emergência com progresso.

## Fase 3 — Projetos, Agendamentos, Mensagens, Portfólio, Relatórios
- Projetos: CRUD + status + upload (Supabase Storage).
- Agendamentos: lista + botão WhatsApp.
- Mensagens: chat simples (suporte).
- Portfólio: galeria de cases.
- Relatórios: gráficos consolidados.

## Fase 4 — IA Nexora + Configurações/Integrações Bancárias
- IA Nexora: chat assistente (copy, marketing, análise) — server fn com gemini-3-flash.
- Configurações → Integrações: formulários Access Token / API Key, instruções passo a passo, status, botões "Testar conexão / Atualizar / Desconectar".
- Aviso de segurança e criptografia das credenciais.
- Perfil + Configurações gerais (notificações, segurança).

## Fase 5 — Nexora Academy
- Migrar a área de cursos atual (`/area`) para `/cursos` rebrandada.
- Manter os 20 módulos + sistema de vídeos complementares já implementado.
- Adicionar trilhas extras: Método 21, IA para Negócios, Tráfego, Finanças, Vendas (como módulos/categorias).

## Detalhes técnicos
- Stack: TanStack Start + Tailwind v4 + shadcn + Supabase + Lovable AI.
- Todas as rotas autenticadas sob `src/routes/_authenticated/`.
- Sidebar em `src/components/app-sidebar.tsx`, layout raiz em `_authenticated/route.tsx` (gerenciado).
- Server fns em `src/lib/*.functions.ts` (finanças, IA, integrações).
- RLS por `auth.uid()` em todas as tabelas novas.
- Recharts para gráficos.
- Credenciais bancárias: armazenar criptografadas (pgcrypto) ou apenas referência — **importante**: integração bancária real (Open Finance) exige certificação; a Fase 4 entrega a **UI/fluxo completo + armazenamento seguro do token**, mas a sincronização real depende de qual provedor você quer usar (Pluggy, Belvo, etc.). Para começar, gravo o token e simulo sync — depois plugamos provedor real.

## Confirmação antes de começar
Posso iniciar pela **Fase 1** (fundação visual + sidebar + todas as rotas como shell + rebrand + botão WhatsApp)? Assim você já vê a Nexora rodando hoje e validamos visual antes de eu construir Finanças/IA por baixo.

Confirma "vai" que eu sigo pela Fase 1.
