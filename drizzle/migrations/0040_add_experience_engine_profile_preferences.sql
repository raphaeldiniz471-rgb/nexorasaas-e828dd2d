ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS onboarding_version integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS onboarding_step integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS experience_style text NOT NULL DEFAULT 'professional',
  ADD COLUMN IF NOT EXISTS preferred_language text NOT NULL DEFAULT 'pt-BR',
  ADD COLUMN IF NOT EXISTS user_type text,
  ADD COLUMN IF NOT EXISTS role_context text,
  ADD COLUMN IF NOT EXISTS team_size text,
  ADD COLUMN IF NOT EXISTS primary_goals text[] NOT NULL DEFAULT '{}'::text[];

UPDATE public.profiles
SET display_name = NULLIF(BTRIM(full_name), '')
WHERE display_name IS NULL;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_experience_style_valid CHECK (experience_style IN ('professional', 'practical', 'playful')),
  ADD CONSTRAINT profiles_preferred_language_valid CHECK (preferred_language IN ('pt-BR', 'pt-PT', 'en', 'es', 'fr', 'de', 'it')),
  ADD CONSTRAINT profiles_onboarding_version_valid CHECK (onboarding_version >= 0),
  ADD CONSTRAINT profiles_onboarding_step_valid CHECK (onboarding_step BETWEEN 0 AND 7);

GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, avatar_url, display_name, onboarding_completed, onboarding_version, onboarding_step, experience_style, preferred_language, user_type, role_context, team_size, primary_goals, updated_at, last_seen_at, timezone, has_seen_trial_offer) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

CREATE OR REPLACE FUNCTION public.sync_profile_display_name()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.display_name IS DISTINCT FROM OLD.display_name AND NULLIF(BTRIM(NEW.display_name), '') IS NOT NULL THEN
    NEW.full_name := NEW.display_name;
  ELSIF NEW.full_name IS DISTINCT FROM OLD.full_name AND NULLIF(BTRIM(NEW.full_name), '') IS NOT NULL THEN
    NEW.display_name := NEW.full_name;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER sync_profile_display_name_trg
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.sync_profile_display_name();