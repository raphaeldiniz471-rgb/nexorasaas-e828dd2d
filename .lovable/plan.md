# Documento Mestre do Projeto (Project Blueprint) — Persistente

Transforma o briefing do Wizard em entidade persistente, versionada, imutável durante a geração e obrigatória para todos os cérebros.

## 1. Banco de dados (migration)

Nova tabela `public.project_master_documents`:

- `id uuid pk`
- `project_id uuid` (referência a `ai_builder_projects.id`, unique + FK)
- `user_id uuid`
- `version int` (incrementa a cada update)
- `status text` — `draft` | `locked` | `generating` | `ready` | `invalid`
- `document jsonb` — payload estruturado (ver §2)
- `checksum text` — hash sha256 do document para detectar corrupção
- `audit jsonb` — último relatório de auditoria (campos vazios, contradições)
- `locked_at timestamptz` (quando entrou em `generating`)
- `created_at`, `updated_at`

Nova tabela `public.project_master_document_history`:
- `id uuid pk`, `master_id uuid fk`, `version int`, `document jsonb`, `diff jsonb`, `changed_by uuid`, `created_at`
- GRANTs padrão + RLS `auth.uid() = user_id`.

## 2. Estrutura do JSON (`document`)

```
{
  identity: { name, type, niche, goal, audience, languages[], countries[], aiPersona },
  branding: { brandName, style, palette, typography, tone },
  landing:  { enabled, sections[], cta, style },
  dashboards: [{ id, name, kpis[], widgets[], menus[] }],
  users:    { profiles[], permissions{}, loginMethods[], flows[] },
  database: { entities[], relations[], features[] },
  integrations: [{ service, apis[], config, status }],
  features: string[],
  rules:    { flows[], automations[], ai[] },
  sourceMap: { <componentId>: { field: "landing.sections[2]", answerId } }
}
```

Todo campo do wizard tem posição fixa; respostas vazias viram `null` explícito com justificativa.

## 3. Módulos novos

- `src/lib/master-document.server.ts`
  - `buildMasterDocumentFromWizard(answers, prompt)` → objeto estruturado
  - `auditMasterDocument(doc)` → `{ valid, issues[] }` (campos vazios sem justificativa, contradições, integrações sem parâmetro, permissões incompletas)
  - `persistMasterDocument(projectId, userId, doc)` (insert/update + history + checksum)
  - `loadMasterDocument(projectId)` / `requireMasterDocument(projectId)` (throw se ausente/inválido)
  - `lockMasterDocument(projectId)` / `unlockMasterDocument(projectId, status)`
  - `updateMasterDocument(projectId, patch)` — versiona + diff + retorna módulos impactados
- `src/lib/master-document.functions.ts` — server functions para o frontend (`saveWizardAnswers`, `getMasterDocument`).

## 4. Integração no fluxo

- `SaasDiscoveryWizard` final: chama `saveWizardAnswers` → cria Documento Mestre `draft` → audita → só libera "Gerar" quando `valid=true`.
- `saas-pipeline.server.ts`:
  1. `requireMasterDocument(projectId)`; se ausente/inválido → aborta com `MASTER_DOCUMENT_MISSING`.
  2. `lockMasterDocument` (status=`generating`).
  3. Passa o `document` como contrato para todos os agentes (orquestrador, classifier, copywriter, dashboard, backend, DB, design). Cérebros passam a receber `master` em vez de reparsear o prompt.
  4. `runMasterComplianceAudit` compara spec × master (não mais × briefing textual).
  5. Ao final: `unlockMasterDocument(status='ready')`.
- Edições posteriores no editor chamam `updateMasterDocument` → versiona + retorna módulos afetados → regenera só os módulos impactados.

## 5. Imutabilidade & rastreabilidade

- Durante `status='generating'`: qualquer `updateMasterDocument` rejeita com `MASTER_LOCKED`.
- Cada componente gerado carrega `sourceRef` apontando ao caminho no documento (ex.: `landing.sections[1]`). Auditoria final marca componente sem `sourceRef` como inválido.

## 6. Copywriter/Compliance

- `saas-landing-copywriter.server.ts`: `parseBriefing` deprecado para SaaS; aceita `MasterDocument` diretamente.
- `master-compliance-audit.server.ts`: recebe `master` e compara literalmente.

## 7. Auditoria bloqueante pré-geração

Rota `POST /api/master/audit` (server-fn) e checagem no botão Gerar:
- campos obrigatórios preenchidos
- integrações com parâmetros
- permissões por perfil
- funcionalidades com definição
- ausência de contradição (ex.: landing=false + seções configuradas)

Falha → UI mostra issues, geração fica bloqueada.

## 8. Ordem de implementação

1. Migration (tabelas + RLS + GRANTs).
2. `master-document.server.ts` (build/audit/persist/lock/version).
3. Server functions + wiring do wizard.
4. Refactor do `saas-pipeline` para consumir `master`.
5. Refactor de copywriter/compliance/dashboards para ler `master`.
6. Rastreabilidade (`sourceRef`) + auditoria final.
7. Edição incremental (updateMasterDocument + regeneração parcial).

## Detalhes técnicos

- Persistência via `supabaseAdmin` só dentro de handlers de `createServerFn` autenticados (regra do template).
- Checksum: `sha256(JSON.stringify(document))` para detectar corrupção antes de qualquer cérebro consumir.
- History diff: usa deep-diff simples (`{ added, removed, changed }`).
- Todos os cérebros passam a receber `master: MasterDocument` por parâmetro; nenhum lê o prompt cru.

Depois de aprovado, implemento na ordem acima.
