---
name: System Learning Engine
description: Memória coletiva de padrões de projeto — reforça o que funciona, penaliza o que precisou ser refeito.
type: feature
---
Tabela `public.system_learning_patterns` (category, pattern, kind, success_count, fail_count, weight, example JSONB, UNIQUE(category,pattern)). Weight = success - 1.5*fail. RPC `record_learning_pattern(_category,_pattern,_kind,_success,_example)` SECURITY DEFINER, executada apenas via service_role. RLS: leitura para authenticated; escrita só service_role.

Helper: `src/lib/system-learning.server.ts`
- `extractPatterns(spec)` → mood/font/layout/density + module:* + page:* + slug:* + section:*
- `recordPatterns(category, patterns, success)` → usa supabaseAdmin.rpc
- `loadLearningDirective(category, limit)` → devolve texto "PREFERIR ... EVITAR ..." injetado no system prompt.

Wiring:
- `system-blueprint.server.ts` → injeta learnDirective no PLANNER_SYSTEM.
- `system-spec.server.ts:generateSystemSpec` → injeta learnDirective no extra do callLLM.
- `system-spec.functions.ts:generateAndPersistSystem` → recordPatterns(success=true) após persistir spec.
- `system-spec.functions.ts:revalidateProjectDesign` → recordPatterns(design antigo, success=false) + recordPatterns(design novo, success=true).
