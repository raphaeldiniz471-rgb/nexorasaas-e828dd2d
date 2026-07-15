
DROP VIEW public.nexora_vertical_intelligence_score;
ALTER TABLE public.nexora_brain_knowledge_blocks ALTER COLUMN quality TYPE numeric USING quality::numeric;
UPDATE public.nexora_brain_knowledge_blocks SET quality = v.q FROM (VALUES
  ('three_act_structure',0.92),('tiktok_reels_patterns',0.90),('pain_solution_proof_offer',0.91),
  ('core_roles',0.90),('reputation_moderation',0.88),('split_payment',0.89),
  ('course_progress',0.90),('gamification',0.87),('tutor_agent',0.88),
  ('ab_testing',0.90),('objection_mapping',0.89),('campaign_learning_loop',0.90)
) AS v(n,q) WHERE nexora_brain_knowledge_blocks.name = v.n;

CREATE VIEW public.nexora_vertical_intelligence_score
WITH (security_invoker=true) AS
SELECT r.brain_name,
       COALESCE(r.meta->>'vertical','general') AS vertical,
       ROUND(AVG(k.quality)::numeric * 100, 1) AS score,
       COUNT(k.id) AS knowledge_blocks,
       r.active
FROM public.nexora_brain_registry r
LEFT JOIN public.nexora_brain_knowledge_blocks k
  ON k.brain = r.brain_name AND k.status='active'
GROUP BY r.brain_name, r.meta, r.active;
GRANT SELECT ON public.nexora_vertical_intelligence_score TO authenticated, service_role;
