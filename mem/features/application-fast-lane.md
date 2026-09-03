---
name: Application Fast Lane (criação < 20s, zero IA externa)
description: Via rápida determinística do Quality Gate para APPLICATION e eliminação de build duplicada no AI Builder
type: feature
---
Criação de APPLICATION é 100% determinística e não chama nenhuma IA externa
(`generateSystemSpec` já era pulado; `runRequirementsAgentSync` é sync).

`evaluateProjectQualityGate()` desvia para `evaluateApplicationFastLane()` quando
`projectIntent/systemType/category === "application"` ou existe `applicationDb(atabase)`.
A via rápida roda só o aplicável ao artefato do app: contaminação, completude,
functional gate e enterprise gate. Não roda auditorias de site/SaaS (motion, assets,
responsive strategy, VisualRefinementEngine, CreativeOrchestrator, landing visual,
composição) nem a varredura de filesystem de shadow modules. Custo medido: ~150–320ms
(antes rodava a cadeia inteira, repetida até 4x pelo auto-heal).

`application-ui-engine.server.ts` emite `href` em todo item de `navigation`/`mobileNav`
(`withHref`), eliminando o bloqueio BROKEN_MENU_NAV.

`ai-builder.tsx` não chama mais `generateProjectCode` após a geração: o código já é
compilado e versionado no servidor por `buildAndPersistProjectCode` dentro de
`generateAndPersistSystem`. O cliente apenas invalida as queries e atualiza o preview.
