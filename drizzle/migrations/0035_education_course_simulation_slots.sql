ALTER TABLE public.edu_assessments
  ADD COLUMN IF NOT EXISTS simulation_slot integer;

CREATE UNIQUE INDEX IF NOT EXISTS edu_assessments_simulation_slot_unique
  ON public.edu_assessments (journey_id, simulation_slot)
  WHERE kind = 'simulation' AND simulation_slot IS NOT NULL;

CREATE INDEX IF NOT EXISTS edu_assessments_journey_kind_created_idx
  ON public.edu_assessments (journey_id, kind, created_at DESC);