
CREATE TABLE IF NOT EXISTS public.nexora_creative_references (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  url text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  aspect text NOT NULL DEFAULT '9:16',
  tags text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.nexora_creative_references TO authenticated, anon;
GRANT ALL ON public.nexora_creative_references TO service_role;

ALTER TABLE public.nexora_creative_references ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "refs_read_all" ON public.nexora_creative_references;
CREATE POLICY "refs_read_all" ON public.nexora_creative_references FOR SELECT TO authenticated, anon USING (true);

INSERT INTO public.nexora_creative_references (url, category, aspect, tags) VALUES
('/__l5e/assets-v1/d4bb4f32-573b-4f11-9840-4098fef02a57/file_0000000024d4720eb3fd9b3158ddf350.png','saas','9:16','{"nexora","saas","business","dark"}'),
('/__l5e/assets-v1/346f9e84-f064-4d4b-a23d-d795d8748fd8/file_00000000917c71f5b14e578f983814d7.png','saas','9:16','{"nexora","saas","business","dark"}'),
('/__l5e/assets-v1/a5ec4bee-44c1-4fd0-9f0f-13dfb8609b64/nexora-video-1783286779323-4.png','viral','9:16','{"viral","social","engagement","yellow"}'),
('/__l5e/assets-v1/4cbe65ca-ac63-4324-9087-da92810a02c8/nexora-video-1783286776423-3.png','viral','9:16','{"viral","social","engagement","yellow"}'),
('/__l5e/assets-v1/5bccea4b-6565-43d7-bf3d-085f352fafc6/nexora-video-1783286772941-2.png','viral','9:16','{"viral","social","engagement","orange"}'),
('/__l5e/assets-v1/feedb8b9-8b87-4d7d-9b30-dba88303225a/nexora-video-1783286770640-1.png','viral','9:16','{"viral","social","engagement","yellow"}'),
('/__l5e/assets-v1/dbf5a5ed-c5ba-46d5-8b07-3ff6ebea7629/nexora-video-1783286769355-1.png','viral','9:16','{"viral","social","engagement","yellow"}'),
('/__l5e/assets-v1/936a18bf-b016-4e92-aabf-fbde91d264a2/nexora-video-1783286768449-1.png','viral','9:16','{"viral","social","engagement","yellow"}'),
('/__l5e/assets-v1/8ba03e95-84ef-4995-bd8f-ea7cc9943e72/file_000000006e90720ea20ab361c4e78909.png','pack','9:16','{"pack","conteudo","purple","download"}')
ON CONFLICT DO NOTHING;
