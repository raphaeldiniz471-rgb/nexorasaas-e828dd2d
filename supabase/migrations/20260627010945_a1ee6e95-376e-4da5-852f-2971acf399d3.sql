ALTER TABLE public.nx_messages ADD COLUMN IF NOT EXISTS is_ai boolean NOT NULL DEFAULT false;
ALTER TABLE public.nx_conversations ADD COLUMN IF NOT EXISTS ai_enabled boolean NOT NULL DEFAULT true;