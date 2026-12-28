
CREATE TABLE public.nx_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved')),
  assigned_admin_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  last_message_preview text,
  unread_for_admin int NOT NULL DEFAULT 0,
  unread_for_user int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.nx_conversations TO authenticated;
GRANT ALL ON public.nx_conversations TO service_role;
ALTER TABLE public.nx_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user sees own conversation" ON public.nx_conversations
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "user creates own conversation" ON public.nx_conversations
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "user/admin update conversation" ON public.nx_conversations
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin delete conversation" ON public.nx_conversations
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.nx_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.nx_conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_role text NOT NULL CHECK (sender_role IN ('user','admin')),
  body text,
  attachment_url text,
  attachment_type text,
  attachment_name text,
  reply_to_id uuid REFERENCES public.nx_messages(id) ON DELETE SET NULL,
  read_at timestamptz,
  delivered_at timestamptz DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX nx_messages_conv_idx ON public.nx_messages(conversation_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.nx_messages TO authenticated;
GRANT ALL ON public.nx_messages TO service_role;
ALTER TABLE public.nx_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "see messages of own/admin conv" ON public.nx_messages
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.nx_conversations c WHERE c.id = conversation_id
    AND (c.user_id = auth.uid() OR public.has_role(auth.uid(),'admin'))));
CREATE POLICY "send messages" ON public.nx_messages
  FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND
    EXISTS (SELECT 1 FROM public.nx_conversations c WHERE c.id = conversation_id
      AND (c.user_id = auth.uid() OR public.has_role(auth.uid(),'admin'))));
CREATE POLICY "update messages" ON public.nx_messages
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.nx_conversations c WHERE c.id = conversation_id
    AND (c.user_id = auth.uid() OR public.has_role(auth.uid(),'admin'))));

CREATE TABLE public.nx_typing (
  conversation_id uuid NOT NULL REFERENCES public.nx_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nx_typing TO authenticated;
GRANT ALL ON public.nx_typing TO service_role;
ALTER TABLE public.nx_typing ENABLE ROW LEVEL SECURITY;
CREATE POLICY "typing access" ON public.nx_typing FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.nx_conversations c WHERE c.id = conversation_id
    AND (c.user_id = auth.uid() OR public.has_role(auth.uid(),'admin'))))
  WITH CHECK (user_id = auth.uid());

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

ALTER PUBLICATION supabase_realtime ADD TABLE public.nx_conversations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.nx_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.nx_typing;

CREATE OR REPLACE FUNCTION public.nx_on_new_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.nx_conversations
     SET last_message_at = NEW.created_at,
         last_message_preview = LEFT(COALESCE(NEW.body, NEW.attachment_name, '[anexo]'), 120),
         unread_for_admin = CASE WHEN NEW.sender_role = 'user' THEN unread_for_admin + 1 ELSE unread_for_admin END,
         unread_for_user  = CASE WHEN NEW.sender_role = 'admin' THEN unread_for_user + 1 ELSE unread_for_user END,
         status = CASE WHEN status = 'resolved' THEN 'open' ELSE status END,
         updated_at = now()
   WHERE id = NEW.conversation_id;
  RETURN NEW;
END; $$;

CREATE TRIGGER nx_on_new_message_trg
AFTER INSERT ON public.nx_messages
FOR EACH ROW EXECUTE FUNCTION public.nx_on_new_message();

CREATE POLICY "chat read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'nx-chat');
CREATE POLICY "chat upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'nx-chat' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "chat delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'nx-chat' AND (auth.uid()::text = (storage.foldername(name))[1] OR public.has_role(auth.uid(),'admin')));
