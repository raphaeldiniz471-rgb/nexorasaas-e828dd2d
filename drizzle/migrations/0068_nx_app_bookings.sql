CREATE TABLE public.nx_app_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  service text NOT NULL,
  pro text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL,
  minutes int NOT NULL,
  ends_at timestamptz NOT NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  status text NOT NULL DEFAULT 'confirmado',
  ip text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.nx_app_bookings TO authenticated;
GRANT ALL ON public.nx_app_bookings TO service_role;
ALTER TABLE public.nx_app_bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dono le agenda" ON public.nx_app_bookings FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id = project_id AND p.user_id = auth.uid()));
CREATE POLICY "dono muda status" ON public.nx_app_bookings FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id = project_id AND p.user_id = auth.uid()));
CREATE INDEX nx_app_bookings_slot ON public.nx_app_bookings (project_id, starts_at);
CREATE OR REPLACE FUNCTION public.nx_app_bookings_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.ends_at := NEW.starts_at + make_interval(mins => NEW.minutes);
    PERFORM pg_advisory_xact_lock(hashtext(NEW.project_id::text || NEW.pro));
    IF EXISTS (SELECT 1 FROM nx_app_bookings b WHERE b.project_id = NEW.project_id AND b.status <> 'cancelado'
      AND (NEW.pro = '' OR b.pro = '' OR b.pro = NEW.pro)
      AND b.starts_at < NEW.ends_at AND b.ends_at > NEW.starts_at) THEN
      RAISE EXCEPTION 'horario_ocupado' USING ERRCODE = '23P01';
    END IF;
  ELSIF current_user <> 'service_role' THEN
    IF NEW.status NOT IN ('confirmado','cancelado','concluido','faltou') THEN RAISE EXCEPTION 'status invalido'; END IF;
    NEW.project_id := OLD.project_id; NEW.service := OLD.service; NEW.pro := OLD.pro; NEW.starts_at := OLD.starts_at;
    NEW.minutes := OLD.minutes; NEW.ends_at := OLD.ends_at; NEW.customer_name := OLD.customer_name; NEW.customer_phone := OLD.customer_phone;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER nx_app_bookings_guard BEFORE INSERT OR UPDATE ON public.nx_app_bookings FOR EACH ROW EXECUTE FUNCTION public.nx_app_bookings_guard();