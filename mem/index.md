# Project Memory

## Core
Nexora = infra 100% própria. PROIBIDO usar Lovable AI Gateway, LOVABLE_API_KEY, AI Actions, agentes Lovable, ou qualquer recurso que consuma créditos Lovable em runtime. Toda IA deve passar por providers externos (OpenAI/Gemini/Anthropic/etc.) com chaves da Nexora.
Lovable é apenas ferramenta de dev — código deve rodar sem ele em produção.
Idioma: português. Edições mínimas, sem reconstruções.
Todos os textos VISÍVEIS gerados pela IA (blueprint + spec) obrigatoriamente em PT-BR; nomes internos (entity/field/state/slug/role) em snake_case inglês.

## Memories
- [Zero-Lovable](mem://constraints/zero-lovable) — proibições de uso da infra Lovable
- [DATA-FIRST Orchestrator](mem://features/data-first-orchestrator) — pipeline system-builder (entities/states/flows/records), tabelas system_*, server fns e RenderEngine
- [Learning engine](mem://features/system-learning) — tabela system_learning_patterns + RPC record_learning_pattern; helpers em src/lib/system-learning.server.ts injetados nos prompts do blueprint e do spec; sucesso reforça, revalidação penaliza.
- [SaaS Builder Brain](mem://features/saas-brain-directive) — diretriz funcional (identidade/dashboard/abas/features/entidades) + blueprints por nicho em src/lib/saas-brain-directive.ts, injetada no saas-pipeline
- [SaaS Originality](mem://constraints/saas-originality) — proibido reutilizar layout/dashboard/identidade entre projetos do mesmo nicho; variar via mulberry32
- [User Prompt Priority](mem://constraints/user-prompt-priority) — prompt do usuário é a maior prioridade; nicho/boas práticas/padrões Nexora ficam abaixo
- [Niche Image Selection](mem://constraints/niche-image-selection) — proibido usar imagens genéricas; toda imagem deve refletir o nicho real e passar por validação de 4 perguntas
- [SaaS Engineering Completeness](mem://constraints/saas-engineering-completeness) — todo SaaS = produto de produção completo, sem TODOs/stubs; stack, arquitetura, segurança e integrações obrigatórias
- [Dashboard Reference Standard](mem://features/dashboard-reference-standard) — padrão oficial permanente de dashboards (arquitetura, KPIs, gráficos, owner+user, desktop≠mobile, 11 critérios de validação); refs em src/assets/dashboard-references/
- [Sales Page Identity](mem://features/sales-page-identity) — cada landing SaaS tem identidade exclusiva (branding+arquitetura+copy+imagem+design únicos), pool de arquiteturas variáveis e validação anti-similaridade
- [SaaS Discovery Required](mem://constraints/saas-discovery-required) — SaaS só é gerado após Discovery Wizard visual (12 etapas + resumo) em saas-discovery-wizard.tsx; regra discovery_first em SAAS_BRAIN_RULES
- [User Answers = Source of Truth](mem://constraints/user-answers-source-of-truth) — respostas do wizard são contrato oficial; landing/dashboards/perfis/integrações/auth/design seguem estritamente as escolhas; auditoria final obrigatória (regra user_answers_source_of_truth)
- [Visual Reference Bank](mem://features/visual-reference-bank) — memória visual permanente (nexora_visual_references + bucket nexora-visual-refs) com análise Gemini, quality gate, diversidade, expansão automática (runLibraryTick / hook /api/public/hooks/visual-reference-tick) e briefing injetado no saas-pipeline; regra visual_reference_bank em SAAS_BRAIN_RULES — inspiração apenas, nunca cópia, wizard sempre vence
- [SaaS Copywriting Engine](mem://features/saas-copywriting-engine) — src/lib/saas-landing-copywriter.server.ts: parseia briefing do Wizard, escolhe uma de 10+ arquiteturas por seed, gera headline/sub/CTAs/bullets exclusivos por tom, valida similaridade Jaccard e reconstrói; regra copywriter_intelligence em SAAS_BRAIN_RULES; plugado no saas-pipeline após frontendAgent
- [Dashboard Intelligence](mem://features/dashboard-intelligence) — dashboard é derivado 100% do Wizard: menu/KPIs/gráficos/tabelas apenas para módulos escolhidos, arquiteturas variáveis por seed, validação de completude + similaridade; regra dashboard_intelligence em SAAS_BRAIN_RULES
- [Copy Fidelity](mem://constraints/copy-fidelity) — copy da landing 100% derivada do briefing; auditCopyFidelity em saas-landing-copywriter.server.ts limpa genéricos e termos de outros nichos; regra copy_fidelity em SAAS_BRAIN_RULES
- [Master Compliance Audit](mem://constraints/master-compliance-audit) — briefing = contrato; runMasterComplianceAudit em src/lib/master-compliance-audit.server.ts audita+auto-corrige spec (nicho/menus/tabelas/widgets/landing) no saas-pipeline; regra master_compliance em SAAS_BRAIN_RULES
- [No Fixed Templates (Etapa 3)](mem://constraints/no-fixed-templates) — arquitetura 100% do MD via Project Architect Brain (src/lib/project-architect-brain.server.ts); templates viraram inspiração; runOriginalityAudit compara com projetos do mesmo nicho; auditoria final via src/lib/dynamic-architecture-audit.ts (8 perguntas); regra no_fixed_templates em SAAS_BRAIN_RULES
- [Autonomous Builder](mem://features/nexora-autonomous-builder) — Orchestrator Brain (Etapa 11) coordena todos os cérebros em src/lib/nexora-orchestrator.server.ts; Master Compliance final com 9 checks bloqueantes; runNexoraAutonomousBuilder é a única porta de entrega
- [Executable Rules Single Source](mem://features/executable-rules-single-source) — ExecutableRule[] é fonte oficial de comportamento; BusinessManifest só documento (spec.businessRulesRaw); projeção substitui spec.businessRules; EXECUTABLE_RULE_SINGLE_SOURCE_GATE bloqueia bypass
- [Frontend Single Source (Bloco 2)](mem://features/frontend-single-source) — FrontendManifest é a única fonte oficial de páginas/menus/widgets; UI Composer materializa (spec.frontendSource='manifest'), Renderer interpreta; FRONTEND_SINGLE_SOURCE_GATE em src/lib/frontend-single-source-gate.server.ts + audit em src/lib/frontend-source-audit.server.ts; trace por página/nav/widget (FrontendTrace)
- [Database Single Source (Bloco 3)](mem://features/database-single-source) — DatabaseManifest é projeção exclusiva das ExecutableRule[]; spec.database.builtFrom='executable_rules', spec.databaseSource='executable_rules', trace por tabela (DbTrace) com executionId/sourceExecutableRule; DATABASE_SINGLE_SOURCE_GATE em src/lib/database-single-source-gate.server.ts bloqueia bypass; compliance database_single_source no orchestrator

