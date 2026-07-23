
# Fase 1 · Bloco 1 — Executable Rules como Fonte Única

Fechamento do primeiro pilar. Nenhum outro bloco será tocado até este estar 100% verde. A auditoria anterior já mapeou as lacunas — este plano ataca exatamente as 4 causas raízes.

## Meta arquitetural

```text
Master Document → BusinessManifest (doc) → ExecutableRule[] → Projection → TODAS as engines
```

Nenhuma engine pode consumir `BusinessManifest` bruto para comportamento em projetos novos. Gate bloqueia bypass.

## Lacunas identificadas na auditoria READ-ONLY

1. Assinaturas das engines aceitam `BusinessRulesOutput` genérico — não exigem `ProjectedBusinessRulesOutput`. Nada impede uma engine de ler `spec.businessRulesRaw` ou receber manifesto bruto.
2. `projectManifest()` não injeta `executionId`/`sourceExecutableRule` nos campos consumíveis (states/transitions/events viram strings puras) → rastreabilidade quebra na saída da projeção.
3. `Living Project Engine` (`living-project-engine.server.ts:360`) chama `buildBusinessManifests` na regeneração e **não** roda `buildExecutableRules` + projeção + gate. Regenerações produzem specs com `businessRulesSource != "executable_rules"`.
4. `EXECUTABLE_RULE_SINGLE_SOURCE_GATE` é invocado apenas no fim do pipeline SaaS. Não é chamado antes/depois de cada engine downstream nem no Living Project.

## Mudanças

### 1. Tipar Projection como contrato oficial
- Em `dashboard-intelligence.server.ts`, `frontend-engine.server.ts`, `database-engine.server.ts`, `ai-orchestration-engine.server.ts`, `role-experience-engine.server.ts` e `enterprise-quality-engine.server.ts`: trocar a assinatura de `BusinessRulesOutput` para `ProjectedBusinessRulesOutput | BusinessRulesOutput` e adicionar uma checagem no topo — se `__source !== "executable_rules"` e existir `executableRules` na spec, lançar `EXECUTABLE_SINGLE_SOURCE_VIOLATION`. Em projetos legados (`executableRules` ausente) aceita fallback silencioso.

### 2. Rastreabilidade na projeção
- Em `executable-rule-projections.server.ts`, enriquecer `projectManifest()` para expor um índice paralelo `__ruleByField` (state → executionId, transition.on → executionId, event → executionId, validation → executionId) e propagar `__executionSignature` no manifesto projetado. Dashboard/Frontend/AI passam a preencher `WidgetTrace` a partir deste índice em vez de campos vazios.

### 3. Fechar Living Project
- Em `living-project-engine.server.ts`: após `buildBusinessManifests`, chamar `buildExecutableRules`, `projectBusinessRulesFromExecutable`, gravar `out.executableRules`, `out.businessRulesRaw`, marcar `out.businessRulesSource = "executable_rules"` e executar `auditExecutableRuleSingleSource` antes de retornar. Se falhar → throw com código `LIVING_PROJECT_SINGLE_SOURCE_VIOLATION`.

### 4. Gate por engine (não só no fim)
- Adicionar helper `assertExecutableSingleSource(spec, stage)` em `executable-rule-single-source-gate.server.ts`. Chamar no início de cada agente downstream em `saas-pipeline.server.ts` (database, frontend, role, ai_orchestration, enterprise_quality). Falha → agente registra `ok:false` e pipeline aborta com `BLOCK_DELIVERY`.

### 5. Memória permanente
- Atualizar `mem/features/executable-rules-single-source.md` acrescentando: (a) exigência de tipar `ProjectedBusinessRulesOutput`, (b) obrigatoriedade de rodar projeção + gate no Living Project, (c) checagem por-agente.

## Critérios de "verde" para Bloco 1

- Nenhum consumidor comportamental (Dashboard, Frontend, Database, AI, Role, Living) lê `spec.businessRulesRaw` ou aceita manifesto sem `__source === "executable_rules"` quando `executableRules` existe.
- `spec.businessRulesSource === "executable_rules"` em todo output do pipeline SaaS **e** do Living Project.
- Gate roda no início de cada agente downstream + no final + em cada regeneração.
- Widgets/screens carregam `executionId` e `sourceExecutableRule` reais, não `undefined`.
- `bunx tsgo` limpo.

## Fora deste bloco (intocado)

Blocos 2–8 (Frontend, Dashboards, Role, Navegação, Database, IA, Living paralelo) permanecem como estão. Só avançam após Bloco 1 aprovado.
