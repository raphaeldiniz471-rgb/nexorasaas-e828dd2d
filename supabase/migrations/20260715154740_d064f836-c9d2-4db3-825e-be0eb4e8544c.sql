
-- Phase 11: Vertical specialists
INSERT INTO public.nexora_brain_registry (brain_name, flow, purpose, input_type, output_type, quality_profile, active, meta) VALUES
('video_director_brain','video','Dirige narrativa, storyboard, ritmo, hooks e retenção de vídeo','brief','storyboard','premium', true, '{"vertical":"video","phase":"11.1","specialties":["storytelling_3atos","tiktok_reels","ads_dor_solucao"]}'::jsonb),
('marketplace_brain','saas','Arquitetura completa de marketplaces: comprador, vendedor, split payment, moderação','brief','marketplace_spec','premium', true, '{"vertical":"marketplace","phase":"11.2","specialties":["catalog","split_payment","reputation","moderation"]}'::jsonb),
('education_brain','saas','Especialista em LMS, cursos, comunidades, mentorias, gamificação e tutor IA','brief','lms_spec','premium', true, '{"vertical":"education","phase":"11.3","specialties":["lms","progresso","certificados","gamificacao","tutor_ia"]}'::jsonb),
('growth_marketing_brain','marketing','Growth loops, hipóteses, testes A/B, previsão de objeções, campanhas','brief','campaign_plan','premium', true, '{"vertical":"marketing","phase":"11.4","specialties":["growth_loops","ab_tests","funnel","objecoes"]}'::jsonb)
ON CONFLICT DO NOTHING;

-- Seed knowledge blocks
INSERT INTO public.nexora_brain_knowledge_blocks (brain, category, name, description, payload, quality, status) VALUES
('video_director_brain','storytelling','three_act_structure','Estrutura de 3 atos com abertura forte, conflito, transformação e CTA','{"acts":["setup","conflict","resolution"],"hook_window_sec":3,"cta":"required"}'::jsonb, 0.92,'active'),
('video_director_brain','platform','tiktok_reels_patterns','Retenção nos 3s iniciais, cortes rápidos, padrões virais','{"first_3s":"pattern_interrupt","cut_every_sec":2.5,"loop":true}'::jsonb, 0.90,'active'),
('video_director_brain','ads','pain_solution_proof_offer','Framework de anúncios: dor, solução, prova, oferta','{"steps":["pain","solution","proof","offer"]}'::jsonb, 0.91,'active'),
('marketplace_brain','architecture','core_roles','Comprador, vendedor, admin, catálogo, pedidos, pagamentos','{"roles":["buyer","seller","admin"],"entities":["catalog","orders","payments"]}'::jsonb, 0.90,'active'),
('marketplace_brain','security','reputation_moderation','Reputação, avaliações, denúncias, moderação','{"features":["ratings","reports","moderation_queue"]}'::jsonb, 0.88,'active'),
('marketplace_brain','financial','split_payment','Comissão, split, carteira, saque','{"provider_defaults":["stripe_connect","mp_marketplace"],"wallet":true}'::jsonb, 0.89,'active'),
('education_brain','lms','course_progress','Cursos, módulos, aulas, progresso, certificados','{"entities":["course","module","lesson","progress","certificate"]}'::jsonb, 0.90,'active'),
('education_brain','engagement','gamification','XP, badges, streaks, ranking','{"mechanics":["xp","badges","streaks","leaderboard"]}'::jsonb, 0.87,'active'),
('education_brain','ai','tutor_agent','Tutor IA responde dúvidas com base no material do curso','{"rag":true,"personality":"mentor"}'::jsonb, 0.88,'active'),
('growth_marketing_brain','experiments','ab_testing','Hipótese → variação → métrica → decisão','{"loop":["hypothesis","variant","measure","decide"]}'::jsonb, 0.90,'active'),
('growth_marketing_brain','funnel','objection_mapping','Mapear objeções por etapa do funil e responder na copy','{"stages":["awareness","consideration","decision"]}'::jsonb, 0.89,'active'),
('growth_marketing_brain','memory','campaign_learning_loop','Campanha → resultado → aprendizado → nova campanha','{"loop":true,"min_runs":3}'::jsonb, 0.90,'active')
ON CONFLICT DO NOTHING;

-- Vertical Intelligence Score view
CREATE OR REPLACE VIEW public.nexora_vertical_intelligence_score AS
SELECT
  r.brain_name,
  COALESCE(r.meta->>'vertical','general') AS vertical,
  ROUND(AVG(k.quality)::numeric * 100, 1) AS score,
  COUNT(k.id) AS knowledge_blocks,
  r.active
FROM public.nexora_brain_registry r
LEFT JOIN public.nexora_brain_knowledge_blocks k
  ON k.brain = r.brain_name AND k.status='active'
GROUP BY r.brain_name, r.meta, r.active;

GRANT SELECT ON public.nexora_vertical_intelligence_score TO authenticated, service_role;
