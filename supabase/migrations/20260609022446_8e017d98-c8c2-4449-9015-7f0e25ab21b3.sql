
-- Enums
CREATE TYPE public.crm_client_status AS ENUM ('lead','negociacao','projeto_iniciado','cliente_ativo','finalizado');
CREATE TYPE public.crm_project_status AS ENUM ('planejamento','em_andamento','aguardando_cliente','concluido','cancelado');
CREATE TYPE public.crm_payment_status AS ENUM ('pago','parcial','pendente','atrasado');

-- crm_clients
CREATE TABLE public.crm_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  full_name text NOT NULL,
  company text,
  phone text,
  whatsapp text,
  email text,
  city text,
  notes text,
  status public.crm_client_status NOT NULL DEFAULT 'lead',
  avatar_url text,
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_clients TO authenticated;
GRANT ALL ON public.crm_clients TO service_role;
ALTER TABLE public.crm_clients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own clients" ON public.crm_clients FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX idx_crm_clients_user ON public.crm_clients(user_id);

-- crm_projects
CREATE TABLE public.crm_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  client_id uuid NOT NULL REFERENCES public.crm_clients(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  start_date date,
  due_date date,
  amount numeric(12,2) NOT NULL DEFAULT 0,
  status public.crm_project_status NOT NULL DEFAULT 'planejamento',
  progress int NOT NULL DEFAULT 0,
  appointment_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_projects TO authenticated;
GRANT ALL ON public.crm_projects TO service_role;
ALTER TABLE public.crm_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own projects" ON public.crm_projects FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX idx_crm_projects_user ON public.crm_projects(user_id);
CREATE INDEX idx_crm_projects_client ON public.crm_projects(client_id);

-- crm_payments
CREATE TABLE public.crm_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  client_id uuid NOT NULL REFERENCES public.crm_clients(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.crm_projects(id) ON DELETE SET NULL,
  amount_total numeric(12,2) NOT NULL DEFAULT 0,
  amount_paid numeric(12,2) NOT NULL DEFAULT 0,
  payment_method text,
  payment_date date,
  status public.crm_payment_status NOT NULL DEFAULT 'pendente',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_payments TO authenticated;
GRANT ALL ON public.crm_payments TO service_role;
ALTER TABLE public.crm_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own payments" ON public.crm_payments FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX idx_crm_payments_user ON public.crm_payments(user_id);
CREATE INDEX idx_crm_payments_client ON public.crm_payments(client_id);

-- crm_activities
CREATE TABLE public.crm_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  client_id uuid REFERENCES public.crm_clients(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.crm_projects(id) ON DELETE SET NULL,
  type text NOT NULL,
  title text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_activities TO authenticated;
GRANT ALL ON public.crm_activities TO service_role;
ALTER TABLE public.crm_activities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own activities" ON public.crm_activities FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX idx_crm_activities_client ON public.crm_activities(client_id);

-- updated_at triggers
CREATE TRIGGER trg_crm_clients_updated BEFORE UPDATE ON public.crm_clients FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_crm_projects_updated BEFORE UPDATE ON public.crm_projects FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_crm_payments_updated BEFORE UPDATE ON public.crm_payments FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Bump client last_activity_at + log activity for projects
CREATE OR REPLACE FUNCTION public.crm_log_project_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.crm_activities(user_id, client_id, project_id, type, title)
    VALUES (NEW.user_id, NEW.client_id, NEW.id, 'project_created', 'Projeto criado: ' || NEW.name);
  ELSIF TG_OP = 'UPDATE' AND (OLD.status <> NEW.status OR OLD.name <> NEW.name OR coalesce(OLD.due_date::text,'') <> coalesce(NEW.due_date::text,'')) THEN
    INSERT INTO public.crm_activities(user_id, client_id, project_id, type, title)
    VALUES (NEW.user_id, NEW.client_id, NEW.id, 'project_updated', 'Projeto atualizado: ' || NEW.name);
  END IF;
  UPDATE public.crm_clients SET last_activity_at = now() WHERE id = NEW.client_id;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_crm_projects_activity AFTER INSERT OR UPDATE ON public.crm_projects FOR EACH ROW EXECUTE FUNCTION public.crm_log_project_activity();

CREATE OR REPLACE FUNCTION public.crm_log_payment_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.crm_activities(user_id, client_id, project_id, type, title, description)
  VALUES (NEW.user_id, NEW.client_id, NEW.project_id, 'payment_' || TG_OP,
          'Pagamento ' || NEW.status, 'R$ ' || NEW.amount_paid::text || ' / ' || NEW.amount_total::text);
  UPDATE public.crm_clients SET last_activity_at = now() WHERE id = NEW.client_id;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_crm_payments_activity AFTER INSERT OR UPDATE ON public.crm_payments FOR EACH ROW EXECUTE FUNCTION public.crm_log_payment_activity();

CREATE OR REPLACE FUNCTION public.crm_log_client_created()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.crm_activities(user_id, client_id, type, title)
  VALUES (NEW.user_id, NEW.id, 'client_created', 'Cliente criado: ' || NEW.full_name);
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_crm_clients_created AFTER INSERT ON public.crm_clients FOR EACH ROW EXECUTE FUNCTION public.crm_log_client_created();

-- Sync appointment when due_date set/changed
CREATE OR REPLACE FUNCTION public.crm_sync_project_appointment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_appt_id uuid;
BEGIN
  IF NEW.due_date IS NULL THEN
    IF NEW.appointment_id IS NOT NULL THEN
      DELETE FROM public.appointments WHERE id = NEW.appointment_id;
      NEW.appointment_id := NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.appointment_id IS NULL THEN
    INSERT INTO public.appointments(user_id, title, description, starts_at, ends_at, all_day, category, priority, status)
    VALUES (NEW.user_id, 'Entrega: ' || NEW.name, NEW.description,
            (NEW.due_date::timestamp), (NEW.due_date::timestamp + interval '1 hour'),
            true, 'crm', 'high', 'pending')
    RETURNING id INTO v_appt_id;
    NEW.appointment_id := v_appt_id;
  ELSE
    UPDATE public.appointments
      SET title = 'Entrega: ' || NEW.name,
          description = NEW.description,
          starts_at = NEW.due_date::timestamp,
          ends_at = NEW.due_date::timestamp + interval '1 hour'
    WHERE id = NEW.appointment_id;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_crm_projects_appointment BEFORE INSERT OR UPDATE OF due_date, name, description ON public.crm_projects FOR EACH ROW EXECUTE FUNCTION public.crm_sync_project_appointment();
