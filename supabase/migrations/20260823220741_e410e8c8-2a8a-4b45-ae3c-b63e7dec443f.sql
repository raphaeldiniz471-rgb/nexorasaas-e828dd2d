-- AUDITORIA 76: impedir que um usuário grave registros vinculados a projetos que não são dele.
DROP POLICY IF EXISTS "own project memory" ON public.project_memory;
CREATE POLICY "own project memory" ON public.project_memory FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND public.nexora_can_access_project(project_id, auth.uid()));

DROP POLICY IF EXISTS "own project requirements" ON public.project_requirements;
CREATE POLICY "own project requirements" ON public.project_requirements FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND public.nexora_can_access_project(project_id, auth.uid()));

DROP POLICY IF EXISTS "own project tasks" ON public.project_tasks;
CREATE POLICY "own project tasks" ON public.project_tasks FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND public.nexora_can_access_project(project_id, auth.uid()));

DROP POLICY IF EXISTS "own project task deps" ON public.project_task_dependencies;
CREATE POLICY "own project task deps" ON public.project_task_dependencies FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND public.nexora_can_access_project(project_id, auth.uid()));

DROP POLICY IF EXISTS "insert own decisions" ON public.project_decisions;
CREATE POLICY "insert own decisions" ON public.project_decisions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.nexora_can_access_project(project_id, auth.uid()));

DROP POLICY IF EXISTS "write own docs" ON public.project_documentation;
CREATE POLICY "write own docs" ON public.project_documentation FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND public.nexora_can_access_project(project_id, auth.uid()));

DROP POLICY IF EXISTS "insert own monitoring" ON public.project_monitoring_checks;
CREATE POLICY "insert own monitoring" ON public.project_monitoring_checks FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.nexora_can_access_project(project_id, auth.uid()));

DROP POLICY IF EXISTS "insert own activity" ON public.project_activity;
CREATE POLICY "insert own activity" ON public.project_activity FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.nexora_can_access_project(project_id, auth.uid()));

DROP POLICY IF EXISTS "manage own alerts" ON public.project_alerts;
CREATE POLICY "manage own alerts" ON public.project_alerts FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND (project_id IS NULL OR public.nexora_can_access_project(project_id, auth.uid())));

DROP POLICY IF EXISTS "manage own automations" ON public.project_automations;
CREATE POLICY "manage own automations" ON public.project_automations FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND (project_id IS NULL OR public.nexora_can_access_project(project_id, auth.uid())));

DROP POLICY IF EXISTS "manage own webhooks" ON public.project_webhooks;
CREATE POLICY "manage own webhooks" ON public.project_webhooks FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND (project_id IS NULL OR public.nexora_can_access_project(project_id, auth.uid())));