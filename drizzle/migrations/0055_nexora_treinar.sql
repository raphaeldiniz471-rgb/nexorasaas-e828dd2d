CREATE TABLE public.nt_profiles (
  user_id uuid PRIMARY KEY,
  height_cm numeric NOT NULL, weight_kg numeric NOT NULL, age int NOT NULL,
  sex text NOT NULL DEFAULT 'm', trains boolean NOT NULL DEFAULT false,
  days_per_week int NOT NULL DEFAULT 3, intensity text NOT NULL DEFAULT 'moderada',
  level text NOT NULL DEFAULT 'iniciante', goal text NOT NULL DEFAULT 'hipertrofia',
  premium boolean NOT NULL DEFAULT false, premium_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.nt_profiles TO authenticated;
GRANT ALL ON public.nt_profiles TO service_role;
ALTER TABLE public.nt_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own select" ON public.nt_profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own insert" ON public.nt_profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND premium = false);
CREATE POLICY "own update" ON public.nt_profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.nt_lock_premium() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('service_role','postgres','supabase_admin') THEN
    NEW.premium := OLD.premium; NEW.premium_at := OLD.premium_at;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER nt_lock_premium BEFORE UPDATE ON public.nt_profiles FOR EACH ROW EXECUTE FUNCTION public.nt_lock_premium();

CREATE TABLE public.nt_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL, amount numeric NOT NULL DEFAULT 50,
  status text NOT NULL DEFAULT 'pending', provider_ref text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nt_payments TO authenticated;
GRANT ALL ON public.nt_payments TO service_role;
ALTER TABLE public.nt_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own pay select" ON public.nt_payments FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.nt_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL, weight_kg numeric, feedback text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, DELETE ON public.nt_evaluations TO authenticated;
GRANT ALL ON public.nt_evaluations TO service_role;
ALTER TABLE public.nt_evaluations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own eval select" ON public.nt_evaluations FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own eval delete" ON public.nt_evaluations FOR DELETE TO authenticated USING (auth.uid() = user_id);