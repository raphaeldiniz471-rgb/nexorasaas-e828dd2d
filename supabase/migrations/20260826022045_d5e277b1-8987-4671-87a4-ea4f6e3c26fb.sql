REVOKE UPDATE (plan, plan_source, subscription_status, trial_status, trial_used, trial_started_at, trial_ends_at) ON public.profiles FROM authenticated;
REVOKE UPDATE (plan, plan_source, subscription_status, trial_status, trial_used, trial_started_at, trial_ends_at) ON public.profiles FROM anon;
GRANT ALL ON public.profiles TO service_role;