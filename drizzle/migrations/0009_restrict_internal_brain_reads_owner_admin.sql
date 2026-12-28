DROP POLICY IF EXISTS "brain_msg_read_auth" ON public.nexora_brain_messages;
CREATE POLICY "brain_msg_read_owner_admin"
ON public.nexora_brain_messages
FOR SELECT
TO authenticated
USING (public.is_owner(auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "nbsp_read_auth" ON public.nexora_brain_self_programming;
CREATE POLICY "nbsp_read_owner_admin"
ON public.nexora_brain_self_programming
FOR SELECT
TO authenticated
USING (public.is_owner(auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "auth read execution_memory" ON public.nexora_brain_execution_memory;
CREATE POLICY "execution_memory_read_owner_admin"
ON public.nexora_brain_execution_memory
FOR SELECT
TO authenticated
USING (public.is_owner(auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role));