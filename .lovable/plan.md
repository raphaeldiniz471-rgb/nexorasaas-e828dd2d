# Sistema de Entrevista Obrigatória — SaaS Discovery Wizard

Consultoria visual em 12 etapas + resumo antes de qualquer geração de SaaS.

## Arquivos novos
- `src/lib/saas-discovery-schema.ts` — schema tipado das 12 etapas, opções (nichos, módulos, perfis, dashboards, logins, design, automações, IA, integrações), regras condicionais e validação obrigatória por etapa.
- `src/lib/saas-discovery-mapper.ts` — converte respostas do wizard → prompt enriquecido + spec inicial (identidade, módulos, perfis/permissões, dashboards+KPIs, auth, landing on/off, design tokens, automações, IA, integrações) consumido pelo `saas-pipeline.server.ts`.
- `src/components/ai-builder/saas-discovery-wizard.tsx` — Wizard visual: barra de progresso, voltar/avançar, autosave (localStorage por usuário), retomada, componentes por tipo de pergunta (cards, checkboxes, radios, chips, toggles, slider, color picker, dropdown, upload de logo), perguntas condicionais, tela de resumo final com botão "Confirmar e gerar".
- `src/components/ai-builder/discovery-fields/*` — primitivos reutilizáveis (CardGrid, ChipMulti, ToggleYesNo, PaletteSelector, KPIPicker) baseados em shadcn existente.

## Arquivos alterados (edição mínima)
- `src/routes/_authenticated/ai-builder.tsx` — quando `systemType === "saas"` (ou inferido) e não houver `discoveryPayload` salvo para o rascunho, montar o wizard antes de habilitar o `openPreview`/pipeline. Bloquear geração até `wizard.completed === true`.
- `src/lib/saas-pipeline.server.ts` — aceitar `discoveryPayload` no input, injetá-lo como fonte de verdade (prioridade máxima, acima de blueprints de nicho) via `SAAS_BRAIN_DIRECTIVE`. Sem payload → erro `DISCOVERY_REQUIRED`.
- `src/lib/saas-brain-directive.ts` — adicionar regra `discovery_first` (nenhum SaaS pode ser gerado sem payload do wizard; respostas do usuário > blueprint do nicho).
- `mem/constraints/`: novo `saas-discovery-required.md` + entrada no `mem/index.md`.

## Regras de UX (aplicadas no wizard)
- 1 pergunta principal por tela; agrupamentos por chips quando multi-seleção.
- Campos livres apenas para: nome, slogan custom, descrição, funcionalidades extras, observações.
- Condicionais: Landing=Não oculta etapa 7 detalhada; "Outro" abre input; perfis selecionados geram sub-perguntas de permissão (matriz visual com toggles).
- Autosave por `draftId` em localStorage; retomada automática.
- Resumo final read-only, editável por "Editar etapa X".

## Detalhes técnicos
- Schema: `DiscoveryStep = { id, title, required, when?(answers), fields: DiscoveryField[] }`; `DiscoveryField` discriminado por `kind` (`cards|chips|radio|checkbox|toggle|slider|color|text|textarea|upload|kpi-matrix|permission-matrix`).
- Validação: `validateStep(stepId, answers)` chamada no "Avançar"; `validateAll(answers)` antes de liberar geração.
- Mapper produz `{ prompt: string, spec: Partial<ProjectSpec>, brandingSeed, modules, roles, dashboards, auth, landing, design, automations, ai, integrations }`.
- `saas-pipeline` recebe `discoveryPayload` e substitui a fase de "inferência de nicho" por leitura direta (nicho continua sendo consultivo).

## Fora do escopo
- Persistência server-side do rascunho (fica em localStorage nesta iteração).
- Alterações em pipelines não-SaaS (site/landing standalone seguem inalterados).
