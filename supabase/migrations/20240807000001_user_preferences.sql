-- This historical migration predates the profiles table in a clean local reset.
-- Apply the columns here when the table already exists; a final migration below
-- reapplies them after the complete schema has been created.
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
