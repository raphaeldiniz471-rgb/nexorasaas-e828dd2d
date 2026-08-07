-- Add language and theme to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS language text DEFAULT 'pt-BR';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS theme text DEFAULT 'black';

-- Update RLS (assuming select/update are already allowed for owners, but making sure)
GRANT ALL ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
