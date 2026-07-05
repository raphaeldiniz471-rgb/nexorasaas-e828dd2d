
-- Seed owner role for raphaeldiniz471@gmail.com
INSERT INTO public.user_roles (user_id, role)
VALUES ('676be207-a3ee-4205-8ba5-f1f93474b40c', 'owner'::app_role)
ON CONFLICT (user_id, role) DO NOTHING;

-- Helper
CREATE OR REPLACE FUNCTION public.is_owner(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.has_role(_user_id, 'owner'::app_role) $$;

-- Block clients from changing plan/pro_bonus_granted_at directly (fixes privilege escalation)
CREATE OR REPLACE FUNCTION public.profiles_block_plan_self_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF NEW.plan IS DISTINCT FROM OLD.plan
     OR NEW.pro_bonus_granted_at IS DISTINCT FROM OLD.pro_bonus_granted_at THEN
    RAISE EXCEPTION 'PROFILES_PLAN_READONLY_FROM_CLIENT'
      USING MESSAGE = 'Alterações de plano só podem ser feitas pelo servidor.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_block_plan_self_update_tg ON public.profiles;
CREATE TRIGGER profiles_block_plan_self_update_tg
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.profiles_block_plan_self_update();
