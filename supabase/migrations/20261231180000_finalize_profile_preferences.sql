-- Re-apply profile preferences after all base schema migrations.
-- Safe for environments where the optional profiles table is not present.
DO $$
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL THEN
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS language text DEFAULT 'pt-BR';
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS theme text DEFAULT 'black';
    GRANT ALL ON public.profiles TO authenticated;
    GRANT ALL ON public.profiles TO service_role;
  END IF;
END
$$;
