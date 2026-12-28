ALTER TABLE public.edu_bank_questions ADD COLUMN IF NOT EXISTS item_number integer;
ALTER TABLE public.edu_bank_questions ADD COLUMN IF NOT EXISTS group_key text;
ALTER TABLE public.edu_bank_questions ADD COLUMN IF NOT EXISTS derived_from uuid[];
ALTER TABLE public.edu_bank_questions ADD COLUMN IF NOT EXISTS derived_key text;
CREATE UNIQUE INDEX IF NOT EXISTS edu_bank_questions_derived_key_uq ON public.edu_bank_questions(derived_key) WHERE derived_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS edu_bank_questions_real_item_uq ON public.edu_bank_questions(source_url, item_number) WHERE origin = 'real' AND item_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS edu_bank_questions_group_idx ON public.edu_bank_questions(group_key);