-- payment_gateways: remove SELECT direto do dono
DROP POLICY IF EXISTS "own gateways" ON public.payment_gateways;

CREATE POLICY "own gateways insert"
  ON public.payment_gateways FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "own gateways update"
  ON public.payment_gateways FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "own gateways delete"
  ON public.payment_gateways FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- user_api_keys: remove SELECT direto do dono
DROP POLICY IF EXISTS "own keys" ON public.user_api_keys;

CREATE POLICY "own keys insert"
  ON public.user_api_keys FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "own keys update"
  ON public.user_api_keys FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "own keys delete"
  ON public.user_api_keys FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);