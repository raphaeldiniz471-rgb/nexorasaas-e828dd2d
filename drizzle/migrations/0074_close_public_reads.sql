DROP POLICY IF EXISTS "nokb_read_relations" ON public.knowledge_relations;
DROP POLICY IF EXISTS "nbcs_read_auth" ON public.nexora_brain_cognitive_state;
DROP POLICY IF EXISTS "stock public read" ON public.nx_app_stock;
CREATE OR REPLACE FUNCTION public.nx_app_stock_public(_app_id text)
RETURNS TABLE(item_name text, qty integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.item_name::text, s.qty::integer FROM public.nx_app_stock s WHERE s.app_id::text = _app_id LIMIT 1000
$$;
GRANT EXECUTE ON FUNCTION public.nx_app_stock_public(text) TO anon, authenticated;