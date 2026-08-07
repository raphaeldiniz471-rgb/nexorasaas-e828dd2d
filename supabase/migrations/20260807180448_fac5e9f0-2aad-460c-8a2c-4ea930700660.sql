CREATE POLICY "Users can create their own usage" ON public.finance_usage FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own usage" ON public.finance_usage FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
GRANT SELECT, INSERT, UPDATE ON public.finance_usage TO authenticated;
GRANT ALL ON public.finance_usage TO service_role;