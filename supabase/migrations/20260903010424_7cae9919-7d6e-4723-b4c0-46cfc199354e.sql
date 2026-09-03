DROP TRIGGER IF EXISTS profiles_block_plan_self_update_trg ON public.profiles;
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (full_name, avatar_url, updated_at, last_seen_at, timezone, has_seen_trial_offer) ON public.profiles TO authenticated;