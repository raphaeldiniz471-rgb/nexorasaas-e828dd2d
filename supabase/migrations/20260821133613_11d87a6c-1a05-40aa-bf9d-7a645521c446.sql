UPDATE public.resource_usage ru
SET total_limit = 1000, updated_at = now()
FROM auth.users u
WHERE u.id = ru.user_id
  AND public.nexora_is_unlimited(u.id)
  AND ru.total_limit < 1000;