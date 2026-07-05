
-- Realtime for owner feed
ALTER TABLE public.profiles REPLICA IDENTITY FULL;
ALTER TABLE public.nexora_credit_purchases REPLICA IDENTITY FULL;
ALTER TABLE public.published_sites REPLICA IDENTITY FULL;
ALTER TABLE public.nexora_admin_actions REPLICA IDENTITY FULL;

ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
ALTER PUBLICATION supabase_realtime ADD TABLE public.nexora_credit_purchases;
ALTER PUBLICATION supabase_realtime ADD TABLE public.published_sites;
ALTER PUBLICATION supabase_realtime ADD TABLE public.nexora_admin_actions;

-- User suspensions
CREATE TABLE IF NOT EXISTS public.user_suspensions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  suspended boolean NOT NULL DEFAULT true,
  reason text,
  by_admin uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.user_suspensions TO authenticated;
GRANT ALL ON public.user_suspensions TO service_role;

ALTER TABLE public.user_suspensions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can view suspensions"
  ON public.user_suspensions FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'owner'::app_role));
