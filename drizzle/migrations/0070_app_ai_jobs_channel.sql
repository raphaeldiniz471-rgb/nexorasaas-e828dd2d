CREATE TABLE public.nx_app_ai_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  end_user_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'image' CHECK (kind IN ('image')),
  prompt text NOT NULL CHECK (char_length(prompt) BETWEEN 3 AND 600),
  status text NOT NULL DEFAULT 'processando' CHECK (status IN ('processando','concluido','falhou')),
  cost int NOT NULL DEFAULT 1,
  result_path text,
  error text,
  ip text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX nx_app_ai_jobs_proj_idx ON public.nx_app_ai_jobs(project_id, created_at DESC);
CREATE INDEX nx_app_ai_jobs_user_idx ON public.nx_app_ai_jobs(end_user_id, created_at DESC);
GRANT SELECT ON public.nx_app_ai_jobs TO authenticated;
GRANT ALL ON public.nx_app_ai_jobs TO service_role;
ALTER TABLE public.nx_app_ai_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner reads ai jobs" ON public.nx_app_ai_jobs FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id = project_id AND p.user_id = auth.uid()));

CREATE TABLE public.nx_app_ai_pause (
  project_id uuid PRIMARY KEY,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nx_app_ai_pause TO authenticated;
GRANT ALL ON public.nx_app_ai_pause TO service_role;
ALTER TABLE public.nx_app_ai_pause ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner reads ai pause" ON public.nx_app_ai_pause FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id = project_id AND p.user_id = auth.uid()));
CREATE POLICY "owner clears ai pause" ON public.nx_app_ai_pause FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id = project_id AND p.user_id = auth.uid()));
GRANT DELETE ON public.nx_app_ai_pause TO authenticated;

-- Reserva atômica: limites + débito dos créditos comprados do dono antes da chamada.
CREATE OR REPLACE FUNCTION public.nx_app_ai_reserve(p_project uuid, p_user uuid, p_prompt text, p_ip text, p_cost int)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_owner uuid; v_bal int; v_id uuid;
BEGIN
  SELECT user_id INTO v_owner FROM ai_builder_projects WHERE id = p_project;
  IF v_owner IS NULL THEN RETURN jsonb_build_object('error','projeto'); END IF;
  PERFORM pg_advisory_xact_lock(hashtext('nxai:' || p_project::text));
  IF EXISTS (SELECT 1 FROM nx_app_ai_pause WHERE project_id = p_project) THEN RETURN jsonb_build_object('error','pausado'); END IF;
  IF (SELECT count(*) FROM nx_app_ai_jobs WHERE end_user_id = p_user AND status = 'processando' AND created_at > now() - interval '3 minutes') >= 2 THEN RETURN jsonb_build_object('error','fila'); END IF;
  IF (SELECT count(*) FROM nx_app_ai_jobs WHERE end_user_id = p_user AND status <> 'falhou' AND created_at > now() - interval '1 day') >= 10 THEN RETURN jsonb_build_object('error','dia'); END IF;
  IF (SELECT count(*) FROM nx_app_ai_jobs WHERE project_id = p_project AND status <> 'falhou' AND created_at > now() - interval '1 hour') >= 300 THEN RETURN jsonb_build_object('error','hora'); END IF;
  SELECT bonus_balance INTO v_bal FROM nexora_credits WHERE user_id = v_owner FOR UPDATE;
  IF coalesce(v_bal,0) < p_cost THEN RETURN jsonb_build_object('error','saldo'); END IF;
  UPDATE nexora_credits SET bonus_balance = bonus_balance - p_cost, updated_at = now() WHERE user_id = v_owner;
  INSERT INTO nx_app_ai_jobs(project_id, end_user_id, prompt, ip, cost) VALUES (p_project, p_user, p_prompt, p_ip, p_cost) RETURNING id INTO v_id;
  INSERT INTO nexora_credit_ledger(user_id, delta, kind, description, project_id) VALUES (v_owner, -p_cost, 'app_ai_image', 'Imagem gerada no app', p_project);
  RETURN jsonb_build_object('id', v_id);
END $$;

-- Falha devolve o crédito (uma vez só).
CREATE OR REPLACE FUNCTION public.nx_app_ai_finish(p_job uuid, p_ok boolean, p_path text, p_error text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE j nx_app_ai_jobs; v_owner uuid;
BEGIN
  SELECT * INTO j FROM nx_app_ai_jobs WHERE id = p_job AND status = 'processando' FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE nx_app_ai_jobs SET status = CASE WHEN p_ok THEN 'concluido' ELSE 'falhou' END, result_path = p_path, error = p_error, updated_at = now() WHERE id = p_job;
  IF NOT p_ok THEN
    SELECT user_id INTO v_owner FROM ai_builder_projects WHERE id = j.project_id;
    UPDATE nexora_credits SET bonus_balance = bonus_balance + j.cost, updated_at = now() WHERE user_id = v_owner;
    INSERT INTO nexora_credit_ledger(user_id, delta, kind, description, project_id) VALUES (v_owner, j.cost, 'app_ai_refund', 'Estorno: geração falhou', j.project_id);
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.nx_app_ai_reserve(uuid,uuid,text,text,int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nx_app_ai_finish(uuid,boolean,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nx_app_ai_reserve(uuid,uuid,text,text,int) TO service_role;
GRANT EXECUTE ON FUNCTION public.nx_app_ai_finish(uuid,boolean,text,text) TO service_role;