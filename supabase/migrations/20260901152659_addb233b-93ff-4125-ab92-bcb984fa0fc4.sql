ALTER TABLE public.nexora_credits REPLICA IDENTITY FULL;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.nexora_credits;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;