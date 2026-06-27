ALTER PUBLICATION supabase_realtime ADD TABLE public.builder_pages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.page_components;
ALTER TABLE public.builder_pages REPLICA IDENTITY FULL;
ALTER TABLE public.page_components REPLICA IDENTITY FULL;