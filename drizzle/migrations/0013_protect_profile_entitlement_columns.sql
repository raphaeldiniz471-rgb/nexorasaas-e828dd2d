REVOKE UPDATE (plan, plan_source, subscription_status, trial_status, trial_used, trial_started_at, trial_ends_at, pro_bonus_granted_at) ON TABLE public.profiles FROM anon, authenticated;
GRANT UPDATE (full_name, avatar_url, last_seen_at, timezone, has_seen_trial_offer, updated_at) ON TABLE public.profiles TO authenticated;

DROP POLICY IF EXISTS "Users can manage their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Profiles are updatable by owner" ON public.profiles;
CREATE POLICY "Profiles are updatable by owner"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);