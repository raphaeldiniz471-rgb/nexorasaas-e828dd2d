ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS nexora_personality text NOT NULL DEFAULT 'profissional';

UPDATE public.profiles
SET nexora_personality = CASE experience_style
  WHEN 'playful' THEN 'ludica'
  WHEN 'practical' THEN 'pratica'
  ELSE 'profissional'
END;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_nexora_personality_valid;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_nexora_personality_valid
  CHECK (nexora_personality IN ('ludica', 'profissional', 'pratica'));

CREATE OR REPLACE FUNCTION public.sync_nexora_personality()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.experience_style IS DISTINCT FROM OLD.experience_style THEN
    NEW.nexora_personality := CASE NEW.experience_style
      WHEN 'playful' THEN 'ludica'
      WHEN 'practical' THEN 'pratica'
      ELSE 'profissional'
    END;
  ELSIF NEW.nexora_personality IS DISTINCT FROM OLD.nexora_personality THEN
    NEW.experience_style := CASE NEW.nexora_personality
      WHEN 'ludica' THEN 'playful'
      WHEN 'pratica' THEN 'practical'
      ELSE 'professional'
    END;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_sync_nexora_personality ON public.profiles;
CREATE TRIGGER profiles_sync_nexora_personality
BEFORE INSERT OR UPDATE OF experience_style, nexora_personality ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.sync_nexora_personality();

GRANT UPDATE (nexora_personality) ON public.profiles TO authenticated;