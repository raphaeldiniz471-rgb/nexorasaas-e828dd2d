-- Índices para os caminhos de leitura mais frequentes da Nexora.
-- Tabelas opcionais podem ser provisionadas por trilhas Drizzle separadas.
-- Criar somente quando a tabela existir no backend Supabase deste ambiente.

DO $$
BEGIN
  IF to_regclass('public.ai_builder_versions') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_ai_builder_versions_project_created
      ON public.ai_builder_versions(project_id, created_at DESC);
  END IF;

  IF to_regclass('public.ai_builder_projects') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_ai_builder_projects_user_updated
      ON public.ai_builder_projects(user_id, updated_at DESC);
  END IF;

  IF to_regclass('public.assistant_messages') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_assistant_messages_conv_created
      ON public.assistant_messages(conversation_id, created_at ASC);
  END IF;

  IF to_regclass('public.assistant_memories') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_assistant_memories_user_updated
      ON public.assistant_memories(user_id, updated_at DESC);
  END IF;

  IF to_regclass('public.social_automations') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_social_automations_user
      ON public.social_automations(user_id);
  END IF;
END
$$;
