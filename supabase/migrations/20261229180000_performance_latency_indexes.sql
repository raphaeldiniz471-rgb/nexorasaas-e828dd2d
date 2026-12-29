-- Índices para os caminhos de leitura mais frequentes da Nexora.
-- Apenas índices: sem alteração de dados, permissões ou políticas RLS.

CREATE INDEX IF NOT EXISTS idx_ai_builder_versions_project_created
  ON public.ai_builder_versions(project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_projects_user_updated
  ON public.projects(user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_assistant_messages_conv_created
  ON public.assistant_messages(conversation_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_assistant_memories_user_updated
  ON public.assistant_memories(user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_social_automations_user
  ON public.social_automations(user_id);
