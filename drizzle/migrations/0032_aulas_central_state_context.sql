ALTER TABLE public.edu_plan_items ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT 'not_started', ADD COLUMN IF NOT EXISTS context jsonb NOT NULL DEFAULT '{}'::jsonb, ADD COLUMN IF NOT EXISTS completed_at timestamptz;
UPDATE public.edu_plan_items SET state = 'completed' WHERE status = 'done' AND state = 'not_started';
ALTER TABLE public.edu_answers ADD COLUMN IF NOT EXISTS time_ms integer, ADD COLUMN IF NOT EXISTS perceived_difficulty smallint, ADD COLUMN IF NOT EXISTS context jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.edu_reviews ADD COLUMN IF NOT EXISTS review_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.edu_journeys ADD COLUMN IF NOT EXISTS prep_type text, ADD COLUMN IF NOT EXISTS area text;
CREATE INDEX IF NOT EXISTS edu_plan_items_user_journey_day_idx ON public.edu_plan_items(user_id, journey_id, day);
CREATE INDEX IF NOT EXISTS edu_mastery_user_node_idx ON public.edu_mastery(user_id, node_id);
CREATE INDEX IF NOT EXISTS edu_nodes_journey_idx ON public.edu_curriculum_nodes(journey_id, parent_id);