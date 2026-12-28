---
name: DATA-FIRST Orchestrator
description: Pipeline data-first do criador de sites — substitui geração de páginas por geração de sistemas (entidades, estados, fluxos, registros)
type: feature
---
# MODO DATA-FIRST (system builder)

Fluxo canônico (substitui o "site generator"):
PROMPT → IntentionParser → EntityBuilder → StateEngine → SystemSpec(JSON) → Supabase → RenderEngine

## Arquivos
- `src/lib/system-spec.server.ts` — schema Zod (SystemSpec) + chamada LLM (aiGateway, taskType="complex"). Devolve SOMENTE JSON do manifesto.
- `src/lib/system-spec.functions.ts` — server fns:
  - `generateAndPersistSystem({projectId, prompt})` → cria spec versionado + entities + states + flows + seed
  - `getActiveSystemSpec({projectId})` → última versão + entities/states/flows/records
  - `upsertSystemRecord`, `deleteSystemRecord`, `transitionRecordState`
- `src/components/ai-builder/system-render-engine.tsx` — UI data-driven (entidades como abas, registros como cards, botões de transição derivados de flows).

## Tabelas (RLS por user_id)
`system_specs` (manifest JSONB + version), `system_entities` (schema/relations), `system_states` (máquina por entidade), `system_flows` (from/to/trigger/action), `system_records` (dados reais + state + parent_id). Todas em REPLICA IDENTITY FULL + realtime.

## Regras
- SystemSpec PROÍBE HTML, paleta, fontes, hero, CTA, copy. Só entidades/estados/fluxos/seed.
- ecommerce → products + cart_items + orders (NEW→IN_CART→CHECKOUT→PAID→FULFILLED).
- saas → users + plans + subscriptions + sessions.
- crm → contacts + deals (LEAD→QUALIFIED→PROPOSAL→WON|LOST) + activities.
- booking → services + appointments (REQUESTED→CONFIRMED→DONE|CANCELED).
- Transições só via `transitionRecordState` (valida from_state + trigger em system_flows).
- RenderEngine NÃO recebe HTML — interpreta dados.
