DO $$
DECLARE t text; p record;
BEGIN
  FOREACH t IN ARRAY ARRAY['capabilities','capability_counterexamples','capability_dependencies','capability_errors','capability_examples','capability_inputs','capability_outputs','capability_recovery','credit_operation_types','design_references','edu_catalog_categories','edu_catalog_subjects','edu_legal_sources','execution_policies','financial_rate_history','knowledge_domains','knowledge_sources','knowledge_tags','nexora_brain_assemblies','nexora_brain_blueprints','nexora_brain_capabilities','nexora_brain_component_relations','nexora_brain_component_versions','nexora_brain_components','nexora_brain_concept_relations','nexora_brain_concepts','nexora_brain_confidence','nexora_brain_conflicts','nexora_brain_cross_learning','nexora_brain_knowledge_candidates','nexora_brain_knowledge_graph','nexora_brain_knowledge_lifecycle','nexora_brain_simulations','nexora_brain_skill_tree','nexora_brain_solution_library','nexora_brain_templates','nexora_brain_verifications','nexora_creative_quality_standard','nexora_creative_references','nexora_design_component_versions','nexora_design_system_official','nexora_media_bank','system_learning_patterns','tool_playbooks','workflow_conditions','workflow_steps','workflow_templates']
  LOOP
    IF to_regclass('public.'||t) IS NULL THEN CONTINUE; END IF;
    FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=t AND cmd IN ('SELECT','ALL') AND qual='true' AND NOT ('service_role' = ANY(roles)) LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, t);
    END LOOP;
    EXECUTE format('REVOKE SELECT ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;