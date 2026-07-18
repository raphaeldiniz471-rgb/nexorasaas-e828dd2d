
## Objetivo
Tornar o Núcleo Cognitivo da Nexora o executor **principal** de raciocínio, mantendo Gemini/OpenAI/Anthropic apenas como fallback opcional desligado por padrão, sem degradar a qualidade das respostas.

## Arquitetura final

```
Usuário
   ↓
Cérebro Principal (roteador de intenção)
   ↓
Fan-out para cérebros especializados:
   Editor · Designer · Marketing · BusinessLogic
   UI · Database · NicheLibrary · Automations
   ↓
Motor de Inferência Nexora (merge + conflict resolution)
   ↓
Resposta Final  (+ telemetria, cache, auditoria)
```

## Etapa 1 — Seed automático dos cérebros

Novo módulo `src/lib/brain-knowledge-seeder.server.ts`:

- Varre fontes internas já existentes:
  - Niche Library (`niche-library/*`, `NichePack`)
  - Business Logic (`business-logic/engine.ts`)
  - Blueprints (`system-blueprint.server.ts`, `saas-pipeline.server.ts`)
  - UI Composer (seções, headers, hero, FAQ, testimonials)
  - Sales Page Intelligence, Quality Reference
  - CRUDs, Automations (event-engine)
  - Dashboards (KPIs universais)
- Para cada cérebro registrado em `nexora_brain_registry`, popula em UPSERT idempotente:
  - `nexora_brain_knowledge_blocks` (payload estruturado por domínio)
  - `nexora_brain_templates` (respostas modelo)
  - `nexora_brain_patterns` (padrões input→output)
  - `nexora_brain_components` (blocos reutilizáveis)
- Rodado em três gatilhos:
  1. Server function `seedBrainKnowledge` (manual, admin-only)
  2. Cron `/api/public/hooks/brain-seed-tick` (diário)
  3. Auto-seed lazy: primeira chamada de um cérebro vazio dispara seed daquele cérebro antes de compor

## Etapa 2 — Motor de Inferência (`nexora-inference-engine.server.ts`)

Substitui `composeNativeResponse`. API única `inferAnswer({ prompt, domain, brainName, context })`:

1. **Intent parsing** — classifica intenção (edição visual, dados, marketing, blueprint, CRUD, etc.) via `intent-engine.ts` já existente + regras determinísticas por domínio.
2. **Brain routing** — seleciona cérebros relevantes a partir de `nexora_brain_registry` filtrando por `flow`/`domain`/tags do prompt.
3. **Retrieval multi-cérebro** — para cada cérebro, busca top-K blocos/templates/patterns/components com score de relevância (match textual normalizado + stemming + boosts por `quality`/`ranking`).
4. **Reasoning combinator** — aplica template filling determinístico: substituição de placeholders com dados do `context` (niche, projectId, spec), composição por regras (`nexora_brain_rules`) e execução de `patterns` (input→output) quando o input casa.
5. **Conflict resolution** — quando dois cérebros retornam saídas divergentes, escolhe pelo maior `confidence * quality`; empate → merge por seção (marketing↔UI↔business).
6. **Confidence real** — nova fórmula usa cobertura de intenção (todas as facetas exigidas têm ativos?), qualidade média ponderada e coerência entre cérebros. Não é threshold artificial; se cobertura=100% e conflitos=0, confidence≈1.0.
7. **Output** — texto final + JSON estruturado (quando `Output.object` era esperado, monta o objeto direto a partir de patterns/templates com placeholders resolvidos).

## Integração no Gateway (`src/lib/ai/gateway.server.ts`)

Alterações mínimas, sem quebrar telemetria:

- Nova env `NEXORA_ALLOW_EXTERNAL` (default `false`).
- `aiGateway.generate()` passa a chamar `inferAnswer` no bloco nativo (linhas ~250–320) em vez de `composeNativeResponse`.
- Quando `passed=true` → retorna resposta nativa (fluxo já existente já grava `used_gateway=false`).
- Quando `passed=false`:
  - Se `NEXORA_ALLOW_EXTERNAL=false` → devolve a resposta nativa mesmo assim (melhor esforço), marca `native_low_confidence=true` na telemetria, **não chama provider externo**.
  - Se `NEXORA_ALLOW_EXTERNAL=true` → executa o loop `generateText` atual (Gemini→OpenAI→Anthropic) como hoje.
- Cache, rate-limit, cost tracking, enforcement de regras, memory injection e brain runtime tracing permanecem intactos.

## Etapa 3 — Aprendizado contínuo

- `brain-self-growth.server.ts` já existe: reforçá-lo para promover respostas nativas de baixa confiança em novos `knowledge_blocks` após validação por qualidade (loop já parcialmente presente em `knowledgeFactoryIngest`).
- KPI de independência (`nexora_brain_independence_score`) alimentado por `used_gateway=false` a cada chamada — já persistido.

## Migração de banco
Nenhuma tabela nova. Apenas garantir que `nexora_brain_registry` tenha os cérebros:
Editor, Designer, Marketing, BusinessLogic, UI, Database, NicheLibrary, Automations, ChiefBrain.
Insert idempotente via server function do seeder, não migration.

## Segurança / auditoria
- Seeder e `inferAnswer` são server-only (`.server.ts`).
- Toda chamada continua a passar por `enforceRules` (regras do Cérebro) e `logCall` em `ai_gateway_calls` (com `native=true`, `provider=lovable`, `model=native-brain`).
- `NEXORA_ALLOW_EXTERNAL` só pode ser alterado por admin.

## Detalhes técnicos

Arquivos criados:
- `src/lib/brain-knowledge-seeder.server.ts` — seeder + `seedBrainKnowledge()` idempotente.
- `src/lib/nexora-inference-engine.server.ts` — `inferAnswer()` (intent → routing → retrieval → combine → conflict → confidence).
- `src/lib/brain-seed.functions.ts` — server function admin-only para disparar seed manual.
- `src/routes/api/public/hooks/brain-seed-tick.ts` — cron endpoint diário (assinatura por `NEXORA_RENDER_SECRET`).

Arquivos editados (diff mínimo):
- `src/lib/ai/gateway.server.ts` — troca `composeNativeResponse` por `inferAnswer`; adiciona flag `NEXORA_ALLOW_EXTERNAL` gating o loop externo.
- `src/lib/brain-native-response.server.ts` — mantido; passa a ser chamado por `inferAnswer` como um dos steps de retrieval (compatibilidade).

Confidence formula (nova):
```
coverage = facetas_com_ativos / facetas_exigidas_pela_intent
quality  = média ponderada de quality dos ativos usados
coherence= 1 - (conflitos / respostas)
confidence = 0.5*coverage + 0.3*quality + 0.2*coherence
```

Fluxo de request:
```
generate() →
  enforceRules →
  inferAnswer() →
    ├─ passed → return (native)
    └─ !passed →
         NEXORA_ALLOW_EXTERNAL=false → return native + flag
         NEXORA_ALLOW_EXTERNAL=true  → generateText chain
```

## Escopo fora
- Não altera schema do banco.
- Não altera pipeline SaaS, UI composer, editor inteligente, testimonials — só a camada de execução do gateway.
- Não muda API pública do `aiGateway.generate` (todos os callers continuam funcionando).

Confirma para eu implementar?
