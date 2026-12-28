DROP TRIGGER IF EXISTS profiles_block_plan_self_update_trg ON public.profiles;
CREATE TRIGGER profiles_block_plan_self_update_trg
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.profiles_block_plan_self_update();