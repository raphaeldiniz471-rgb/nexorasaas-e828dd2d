ALTER TABLE public.edu_dialog_state
  ADD COLUMN IF NOT EXISTS pedagogical_context jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.edu_questions
  ADD COLUMN IF NOT EXISTS pedagogical_metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.edu_answers
  ADD COLUMN IF NOT EXISTS error_type text,
  ADD COLUMN IF NOT EXISTS error_evidence jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.edu_mastery
  ADD COLUMN IF NOT EXISTS estimated_level text NOT NULL DEFAULT 'iniciante',
  ADD COLUMN IF NOT EXISTS next_intervention jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.edu_answers
  ADD CONSTRAINT edu_answers_error_type_check CHECK (
    error_type IS NULL OR error_type IN (
      'conceitual', 'interpretacao', 'calculo', 'atencao', 'formula',
      'unidade', 'procedimento', 'pre_requisito', 'incompleta',
      'justificativa_insuficiente', 'em_branco'
    )
  );

ALTER TABLE public.edu_mastery
  ADD CONSTRAINT edu_mastery_estimated_level_check CHECK (
    estimated_level IN ('iniciante', 'basico', 'intermediario', 'avancado')
  );

CREATE INDEX IF NOT EXISTS edu_answers_error_type_idx
  ON public.edu_answers (user_id, error_type, graded_at DESC)
  WHERE error_type IS NOT NULL;

CREATE INDEX IF NOT EXISTS edu_mastery_level_idx
  ON public.edu_mastery (journey_id, estimated_level, mastery);

COMMENT ON COLUMN public.edu_dialog_state.pedagogical_context IS 'Contexto pedagógico ativo normalizado: matéria, tema, subtema, objetivo, modalidade e preferências.';
COMMENT ON COLUMN public.edu_questions.pedagogical_metadata IS 'Contrato pedagógico e blueprint aplicados à questão.';
COMMENT ON COLUMN public.edu_answers.error_type IS 'Taxonomia determinística do erro identificado na correção.';
COMMENT ON COLUMN public.edu_answers.error_evidence IS 'Evidências e intervenção pedagógica associadas ao erro.';
COMMENT ON COLUMN public.edu_mastery.estimated_level IS 'Nível dinâmico estimado por tema a partir do domínio observado.';
COMMENT ON COLUMN public.edu_mastery.next_intervention IS 'Próxima intervenção adaptativa recomendada para o tema.';