INSERT INTO public.user_roles (user_id, role)
SELECT id, 'owner'::public.app_role FROM auth.users WHERE lower(email) = 'raphaeldiniz471@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;