ALTER TABLE public.edu_gamification ADD COLUMN IF NOT EXISTS plan jsonb;
ALTER TABLE public.edu_gamification ADD COLUMN IF NOT EXISTS achievements text[] NOT NULL DEFAULT '{}';