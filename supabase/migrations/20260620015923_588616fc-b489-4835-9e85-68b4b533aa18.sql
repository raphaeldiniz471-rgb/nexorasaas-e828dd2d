GRANT SELECT, INSERT, UPDATE, DELETE ON public.ads_connections TO authenticated;
GRANT ALL ON public.ads_connections TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ads_oauth_states TO authenticated;
GRANT ALL ON public.ads_oauth_states TO service_role;
CREATE POLICY "Users manage own ads oauth states" ON public.ads_oauth_states FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);