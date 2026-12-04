ALTER TABLE public.app_end_users
  ADD COLUMN avatar_path text,
  ADD COLUMN theme text NOT NULL DEFAULT 'app' CHECK (theme IN ('app','light','dark')),
  ADD COLUMN locale text NOT NULL DEFAULT 'pt-BR' CHECK (locale IN ('pt-BR','en-US','es-ES'));