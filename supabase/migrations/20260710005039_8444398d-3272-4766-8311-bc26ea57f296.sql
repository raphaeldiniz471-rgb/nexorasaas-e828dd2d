DROP POLICY IF EXISTS "typing access" ON public.nx_typing;
CREATE POLICY "typing access" ON public.nx_typing
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.nx_conversations c
    WHERE c.id = nx_typing.conversation_id
      AND (c.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
  )
)
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.nx_conversations c
    WHERE c.id = nx_typing.conversation_id
      AND (c.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
  )
);