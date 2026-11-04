
- Educação: src/lib/education/ (engine puro + brains + orchestrator); tabelas edu_* só leitura no cliente, gabarito em edu_question_keys sem acesso do navegador, lock por gatilho — impede manipulação de notas pelo frontend.
- Google sign-in só via `lovable.auth.signInWithOAuth("google")`; nunca `supabase.auth.signInWithOAuth` para Google — o fluxo direto gera redirect_uri_mismatch.
- Capacidades/roteamento: `src/lib/capabilities/registry.ts` é a fonte única; o Router roda antes do Assistente e do Criador de Projetos (antes de cobrar créditos) — evita regras de capacidade espalhadas.
- Aulas é uma capacidade interna do Assistente; a interface compartilhada preserva `/aulas` apenas por compatibilidade — evita navegação e motores educacionais paralelos.
- O contrato pedagógico e as estratégias por disciplina vivem em `src/lib/education/pedagogy.ts` e alimentam o motor existente — evita pedagogia duplicada entre Assistente, Aulas, avaliações e documentos.

- Central de Aulas: `central.ts` + `centralView` centralizam progresso; cursos reutilizam `edu_journeys`; capas usam `getCourseCover`, priorizam `cover_url` e têm fallback.
- Simulados de curso usam slots idempotentes 1–3 liberados nos dias 10, 20 e 30; a restrição fica no servidor e no índice único — impede antecipação e duplicação concorrente.
- `/estudos/$id` usa menu vertical exclusivo, recolhível e sobreposto ao conteúdo; abre sempre em Curso, fecha ao escolher uma área e retorna ao Assistente no fim — preserva largura total e evita duplicar a navegação global.
- Concursos: catálogo (`edu_catalog_*`), banco compartilhado (`edu_bank_questions` + gabarito em `edu_bank_keys` só no servidor) e regras puras em `src/lib/education/concursos.ts`; origem "real" exige banca/concurso/ano/cargo/fonte via gatilho — impede questão inventada apresentada como oficial.
- Questões adaptadas são moldadas por `forgeVariants` (src/lib/education/concursos.ts) combinando itens reais do mesmo bloco, com `derived_key` idempotente e gabarito derivado do oficial — nada inventado, sem IA externa.
- Exercícios priorizam questões reais/adaptadas (`bankQuestionsFor`); materiais e ≥4 vídeos são pré-gerados (`courseMaterials`/`courseVideos`) — evita conteúdo fraco ou sob demanda.
- Educação: sem diagnóstico inicial — a jornada vai direto de CURRICULUM_READY para PROFILE_CREATED→PLAN_READY; jornadas antigas paradas em DIAGNOSIS_* avançam sozinhas via ensurePlanReady no orchestrator — o nível do aluno é medido pelos resultados reais, não por prova de entrada.
- Documentos variam por tipo; mapa mental só quando pedido. Slides é interno ao Assistente, com modelo versionado e exportações PDF/PPTX.
- Automação social: `src/lib/social/*` (regras puras, executor idempotente por conta/horário, comandos do chat) e UI em `workspace/automations/hub.tsx` dentro de Assistente → Automações — nunca marcar "Publicado" sem confirmação real.
- Conexão social é OAuth por usuário (oauth.server.ts/oauth.functions.ts + rota /oauth/social/return); tokens criptografados em `social_account_tokens` (só service_role) — nunca expor token ou usar credencial de workspace para conta de usuário.
- Automações são templates imutáveis que abrem instâncias isoladas por usuário; eventos operacionais ficam separados das execuções por plataforma — preserva configuração, auditoria e falhas independentes.

- AI Builder: `src/lib/site-state/` é a fonte única estruturada (camadas system_defaults/ai_generated_state/user_explicit_overrides, persistida em `ai_builder_projects.site_state`); criação, edição e regeneração leem/escrevem nele e HTML é só saída — evita engines concorrentes sobrescreverem decisões do usuário.
- Cores do AI Builder: `src/lib/site-state/palette.ts` é a única autoridade (resolveProjectPalette → tokens semânticos OKLCH validados por WCAG → bloco canônico `#nexora-palette`, sem !important); pedidos globais de cor no chat viram `set_palette` e são persistidos em `user_explicit_overrides` — evita engines concorrentes, patches de texto e perda da paleta em novas seções/regenerações.
- Layout do AI Builder: `src/lib/site-state/layout.ts` é a única fonte de container, ritmo, split e alternância (contador só de seções split, grid-template-areas, sem rtl/display:contents) — evita eixos e lados inconsistentes entre engines.
- Nexora Engine V2 (`src/lib/nexora-engine-v2/`): pipeline isolado ligado só por `NEXORA_ENGINE_V2="1"`; repara antes de reprovar, pergunta no chat (sem cobrar) quando faltam dados e usa foto anexada do armazenamento como referência visual — nunca inventa dados. Regras internas em `src/lib/nexora-engine-v2/AGENTS.md`.
- Banco de Dados Seguro: regras em `src/lib/vault/AGENTS.md`.
- Talk Core integration reuses its scheduler for assistant planning and owner-only read monitoring; read `src/lib/talk-core/AGENTS.md` — avoids duplicate execution.
- Generated-app end-user accounts live in `app_end_users` (service_role only) via `/api/public/app-auth` + `src/lib/app-auth*.ts`; HMAC sessions with APP_AUTH_SECRET, Google reuses the existing Google callback through signed `app.` state, returns only to own/published origins — keeps app users separate from Nexora accounts.
