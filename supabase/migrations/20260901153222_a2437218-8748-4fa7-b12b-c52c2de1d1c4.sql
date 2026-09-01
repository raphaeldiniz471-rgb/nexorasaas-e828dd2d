-- Conversas do Assistente IA
CREATE TABLE public.assistant_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL DEFAULT 'Nova conversa',
  last_message_at timestamptz NOT NULL DEFAULT now(),
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_conversations TO authenticated;
GRANT ALL ON public.assistant_conversations TO service_role;
ALTER TABLE public.assistant_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own conversations" ON public.assistant_conversations FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX idx_assistant_conversations_user ON public.assistant_conversations(user_id, last_message_at DESC);

CREATE TABLE public.assistant_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.assistant_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('user','assistant','system')),
  content text NOT NULL DEFAULT '',
  actions jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_messages TO authenticated;
GRANT ALL ON public.assistant_messages TO service_role;
ALTER TABLE public.assistant_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own messages" ON public.assistant_messages FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX idx_assistant_messages_conv ON public.assistant_messages(conversation_id, created_at DESC);

CREATE TABLE public.assistant_memories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  key text NOT NULL,
  value text NOT NULL,
  category text NOT NULL DEFAULT 'geral',
  source text NOT NULL DEFAULT 'assistant',
  pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_memories TO authenticated;
GRANT ALL ON public.assistant_memories TO service_role;
ALTER TABLE public.assistant_memories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own memories" ON public.assistant_memories FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX idx_assistant_memories_user ON public.assistant_memories(user_id, updated_at DESC);

CREATE TABLE public.assistant_automations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  trigger_type text NOT NULL DEFAULT 'schedule' CHECK (trigger_type IN ('schedule','once','manual')),
  schedule_kind text NOT NULL DEFAULT 'daily' CHECK (schedule_kind IN ('daily','weekly','once','manual')),
  weekday smallint,
  run_time time NOT NULL DEFAULT '08:00',
  run_at timestamptz,
  timezone text NOT NULL DEFAULT 'America/Sao_Paulo',
  action_kind text NOT NULL CHECK (action_kind IN ('daily_organization','weekly_review','reminder','task_followup','planning','custom_prompt')),
  action_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused')),
  last_run_at timestamptz,
  last_run_status text,
  last_error text,
  next_run_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_automations TO authenticated;
GRANT ALL ON public.assistant_automations TO service_role;
ALTER TABLE public.assistant_automations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own automations" ON public.assistant_automations FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX idx_assistant_automations_user ON public.assistant_automations(user_id, created_at DESC);
CREATE INDEX idx_assistant_automations_due ON public.assistant_automations(next_run_at) WHERE status = 'active';

CREATE TABLE public.assistant_automation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  automation_id uuid NOT NULL REFERENCES public.assistant_automations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  status text NOT NULL CHECK (status IN ('success','error','skipped')),
  output text,
  error text,
  trigger_source text NOT NULL DEFAULT 'schedule',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_automation_runs TO authenticated;
GRANT ALL ON public.assistant_automation_runs TO service_role;
ALTER TABLE public.assistant_automation_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own automation runs" ON public.assistant_automation_runs FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX idx_assistant_runs_auto ON public.assistant_automation_runs(automation_id, created_at DESC);

CREATE TABLE public.assistant_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  conversation_id uuid REFERENCES public.assistant_conversations(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text,
  entity_id text,
  summary text NOT NULL,
  result text NOT NULL DEFAULT 'ok',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_activity TO authenticated;
GRANT ALL ON public.assistant_activity TO service_role;
ALTER TABLE public.assistant_activity ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own activity" ON public.assistant_activity FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX idx_assistant_activity_user ON public.assistant_activity(user_id, created_at DESC);

CREATE TRIGGER trg_assistant_conversations_touch BEFORE UPDATE ON public.assistant_conversations
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_assistant_memories_touch BEFORE UPDATE ON public.assistant_memories
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_assistant_automations_touch BEFORE UPDATE ON public.assistant_automations
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();