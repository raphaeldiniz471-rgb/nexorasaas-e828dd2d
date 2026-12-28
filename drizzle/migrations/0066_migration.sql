CREATE TABLE public.nx_app_tab_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  code text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('order','plan','reserve')),
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  total numeric(12,2) NOT NULL DEFAULT 0,
  method text NOT NULL CHECK (method IN ('pix','whatsapp','manual')),
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','aguardando_pagamento','pago','cancelado','concluido')),
  end_user_id uuid,
  customer_name text,
  ip text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, code)
);
CREATE INDEX nx_app_tab_orders_proj ON public.nx_app_tab_orders(project_id, created_at DESC);
GRANT SELECT, UPDATE ON public.nx_app_tab_orders TO authenticated;
GRANT ALL ON public.nx_app_tab_orders TO service_role;
ALTER TABLE public.nx_app_tab_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dono lê pedidos" ON public.nx_app_tab_orders FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id = project_id AND p.user_id = auth.uid()));
CREATE POLICY "dono atualiza status" ON public.nx_app_tab_orders FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id = project_id AND p.user_id = auth.uid()));
-- Dono só muda status; itens/total/cliente são imutáveis.
CREATE OR REPLACE FUNCTION public.nx_app_tab_orders_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.role() <> 'service_role' THEN
    IF NEW.items IS DISTINCT FROM OLD.items OR NEW.total IS DISTINCT FROM OLD.total OR NEW.project_id IS DISTINCT FROM OLD.project_id
       OR NEW.code IS DISTINCT FROM OLD.code OR NEW.end_user_id IS DISTINCT FROM OLD.end_user_id OR NEW.kind IS DISTINCT FROM OLD.kind THEN
      RAISE EXCEPTION 'Somente o status do pedido pode ser alterado';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER nx_app_tab_orders_guard BEFORE UPDATE ON public.nx_app_tab_orders FOR EACH ROW EXECUTE FUNCTION public.nx_app_tab_orders_guard();