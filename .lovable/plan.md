# Documento Mestre = Única Fonte da Verdade

## Objetivo
Eliminar dependência do prompt bruto no pipeline SaaS. Toda decisão passa a ler exclusivamente o `MasterDocument` persistido.

## Etapas

### 1. Reordenar o pipeline (`src/lib/saas-pipeline.server.ts`)
Fluxo novo:
```text
Wizard → saveWizardMasterDocument → validate → lockMasterDocument
       → loadMasterDocument (spec.masterDocument disponível ANTES dos agentes)
       → orchestrator → classifier(md) → niche(md) → strategy(md)
       → product_blueprint(md) → frontend(md) → backend(md)
       → database(md) → integration(md) → dashboard(md)
       → copywriter(md) → master_compliance(md) → quality_gate(md)
       → unlock(ready)
```
`masterDocument` injetado no `ctx` de todos os agentes. Sem MD → abort com `MASTER_DOCUMENT_MISSING`.

### 2. Novo módulo `src/lib/master-document-accessors.ts`
Helpers puros que os cérebros consomem no lugar de regex/parseBriefing:
- `getNiche(md)`, `getName(md)`, `getSlogan(md)`
- `getModules(md)`, `getRoles(md)`, `getPermissions(md, role)`
- `getDashboards(md)`, `getKpis(md, dashboard)`
- `getIntegrations(md)`, `getAuth(md, role)`
- `getLandingPages(md)`, `getLandingElements(md)`
- `getBrand(md)` (paleta, tipografia, estilos)
- `getAudience(md)`, `getGoal(md)`, `getProblem(md)`, `getDescription(md)`
- `getLanguages(md)`, `getCountries(md)`, `getBusiness(md)`

### 3. Migrar leitores de prompt
Substituir em cada arquivo por acessors do MD. Alvos:
- `saas-landing-copywriter.server.ts` — remover `parseBriefing`, receber `md` e derivar copy dele.
- `master-compliance-audit.server.ts` — parar de reconstruir MD do prompt; ler o persistido.
- `spec-niche-validator.server.ts` — `detectNiche` do prompt → `md.identity.niche`.
- `saas-brain-directive.ts` (regras que leem prompt).
- `visual-reference-bank.server.ts` — briefings visuais a partir do MD.
- `ui-composer.server.ts` — landing/auth/product materializados via MD.
- `entity-seed-generator.ts` — nicho/marca via MD.
- `saas-pipeline.server.ts` agents internos (strategy/product/frontend/backend/dashboard/integration).
- Qualquer uso de `extractLockedName`, `extractUserProducts`, `applyUserBriefingLocks`, `detectSaasNiche`.

Funções antigas viram deprecated/no-op ou são removidas quando não houver mais chamador.

### 4. Guard-rail
`assertMasterDocument(md)` no topo de cada agente. Sem MD → `throw new Error('MASTER_DOCUMENT_REQUIRED:<agent>')`.

### 5. Auditoria pós-refactor
Script `src/lib/__audits__/master-source-of-truth-audit.ts` (invocável via server-fn admin) que:
- greps por `parseBriefing|extractLockedName|extractUserProducts|applyUserBriefingLocks|detectNiche\(prompt|regex sobre prompt` dentro de `src/lib`.
- reporta arquivo, função, motivo, impacto, correção.
- roda `runSaasPipeline` com prompt sintético e valida que nenhum agente recebeu prompt bruto (spy).

### 6. Testes
Adicionar em `src/lib/__tests__/master-document-source-of-truth.test.ts`:
- Pipeline aborta sem MD.
- MD manda em conflito com prompt (prompt fala "clínica", MD diz "academia" → resultado = academia).
- Copywriter usa somente campos do MD.

## Detalhes técnicos
- `masterDocument` já é anexado em `system-spec.functions.ts`; mover essa injeção para ANTES de `generateSystemSpec` e propagar no `ctx` dos agentes SaaS.
- Manter `prompt` no `spec.originalPrompt` só para auditoria/histórico — nunca lido por agentes.
- `parseBriefing` marcado `@deprecated` + `throw` se `process.env.NEXORA_STRICT_MD === '1'` (ligado por padrão em prod).

## Fora de escopo
- Parser Universal (próximo passo).
- Alterações no Wizard UI.
- Mudanças em pipelines não-SaaS.

## Critério de aceite
- Grep por `parseBriefing(` em código de geração SaaS = 0 hits.
- Todos os agentes recebem `md` como parâmetro tipado.
- Auditoria automática reporta 0 violações.
- Testes verdes.
