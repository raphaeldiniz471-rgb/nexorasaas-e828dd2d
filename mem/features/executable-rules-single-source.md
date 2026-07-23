---
name: Executable Rules Single Source
description: ExecutableRule[] é a fonte única oficial de comportamento; BusinessManifest vira apenas documento de origem
type: feature
---
Arquitetura oficial (Etapa 3.2):
Master Document → BusinessManifest (documento) → ExecutableRule[] (comportamento) → Todas as Engines → Frontend → Renderer.

Fluxo no pipeline (`src/lib/saas-pipeline.server.ts`):
1. `buildBusinessManifests()` gera documento de origem em `spec.businessRulesRaw`.
2. `buildExecutableRules()` gera `spec.executableRules` (fonte oficial de comportamento).
3. `projectBusinessRulesFromExecutable()` (`src/lib/executable-rule-projections.server.ts`) devolve projeção compatível com `BusinessRulesOutput` mas 100% derivada dos executáveis; substitui `spec.businessRules` e marca `spec.businessRulesSource = "executable_rules"`.
4. Todos os engines downstream (Database, Frontend, Role Experience, AI Orchestration, Dashboard Intelligence, Living Project) recebem a projeção — nenhum consome o manifesto bruto quando ExecutableRule existe.
5. `EXECUTABLE_RULE_SINGLE_SOURCE_GATE` (`src/lib/executable-rule-single-source-gate.server.ts`) bloqueia entrega se a projeção não estiver ativa em projetos com executáveis; libera modo LEGACY apenas quando `spec.executableRules` ausente (projetos antigos).

Rastreabilidade obrigatória em widgets/screens: `executionId`, `sourceExecutableRule`, `origin`, `justification`, `sourceBusinessRule`, `sourceModule`, `sourceFeature` (ver `WidgetTrace` em `dashboard-intelligence.server.ts`).

Regra permanente: nunca reintroduzir leitura direta de `BusinessManifest` bruto em engines de comportamento. Ele existe apenas como documento em `spec.businessRulesRaw`.
