
# Nexora AI Gateway — Plano

Escopo enorme. Vou entregar em fases reais, sem prometer infra que o stack atual (TanStack Start + Cloudflare Workers + Supabase) não suporta nativamente. Tudo passa por um **gateway central server-side**, com roteamento, fallback, cache, fila, métricas e créditos Nexora.

## Princípios

- Stack: TanStack Start (Workers). Sem Kubernetes/load balancer próprio — escala horizontal é nativa do Workers.
- Toda chamada de IA do app passa por **um único módulo server-only**: `src/lib/ai/gateway.server.ts`.
- Chaves só no backend (`LOVABLE_API_KEY`, `OPENAI_API_KEY`, futuras: `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `DEEPSEEK_API_KEY`).
- Créditos Nexora cobrados via RPCs já existentes (`ai_builder_reserve_credits` / `ai_builder_refund_credits`).

## Arquitetura

```text
client → createServerFn → gateway.invoke(task)
                            ├─ router (escolhe provider/modelo por taskType)
                            ├─ cache (hash do prompt+modelo, TTL)
                            ├─ creditos (reserve → call → refund on error)
                            ├─ provider adapter (openai|gemini|claude|deepseek|lovable)
                            ├─ fallback chain
                            └─ telemetry (ai_gateway_calls)
```

## Fases

### Fase 1 — Núcleo (esta entrega)
1. `src/lib/ai/types.ts` — `TaskType`, `AiRequest`, `AiResponse`, `ProviderId`.
2. `src/lib/ai/providers/*.server.ts` — adapters: `lovable`, `openai`. Interface única `chat({messages, model, json?})`. Gemini/Claude/DeepSeek com stubs prontos (sem key configurada → desabilitado, sem quebrar).
3. `src/lib/ai/router.server.ts` — mapa `taskType → [providerPreference]`:
   - `simple` (clarify, classify) → Lovable Gemini Flash
   - `medium` (site spec, criativos) → Lovable Gemini Flash → OpenAI gpt-5-mini
   - `complex` (refactor, análise longa) → OpenAI gpt-5 → Lovable Gemini Pro
4. `src/lib/ai/cache.server.ts` — cache em tabela `ai_gateway_cache` (hash sha256 do `{provider,model,messages,json}` + TTL configurável; default 1h para tarefas determinísticas, off para criativas).
5. `src/lib/ai/gateway.server.ts` — `invoke({userId, taskType, messages, costCredits, cacheable})`:
   - reserve créditos (se `costCredits>0` e não unlimited),
   - tenta cache,
   - itera fallback chain (timeout por tentativa, retry 1x em 5xx/429),
   - registra telemetria,
   - refund em qualquer falha terminal.
6. Migração:
   - `ai_gateway_calls` (user_id, task_type, provider, model, status, latency_ms, input_tokens, output_tokens, cost_credits, error_code, created_at) + GRANTs + RLS (user vê próprio; admin vê tudo).
   - `ai_gateway_cache` (hash pk, response jsonb, expires_at) — apenas service_role.
7. Refatorar `site-generator.functions.ts` e `creatives-ai.functions.ts` para usarem `gateway.invoke(...)` ao invés de chamarem o gateway Lovable direto.

### Fase 2 — Observabilidade
- Painel admin em `/admin` (já existe rota): cards de RPM, latência p50/p95, taxa de erro, custo por provider, top users — query agregada em `ai_gateway_calls`.
- Vista de "saúde dos provedores" (último erro, circuit breaker state).

### Fase 3 — Resiliência avançada
- **Circuit breaker** por provider (estado em memória do worker + tabela `ai_provider_health` para coordenar entre instâncias com TTL curto).
- **Fila assíncrona** para tarefas pesadas (gerar site): salva job em `ai_jobs` (status: queued|running|done|failed), worker via `setTimeout`/cron consome. Cliente faz polling. *Esta fase é opcional — Workers já lidam bem com sync até ~30s.*
- Rate limiting por usuário reusando padrão de `ai_builder_check_rate_limit`.

### Fase 4 — Novos provedores
- Adicionar Gemini direto / Claude / DeepSeek: criar adapter, registrar no router, pedir secret via `add_secret` quando o usuário quiser ativar.

## O que NÃO vou fazer (e por quê)

- **Kubernetes, múltiplas instâncias do gateway, load balancer próprio**: o runtime é Cloudflare Workers — já é multi-região, auto-scale e stateless. Adicionar isso seria teatro de infra.
- **Redis dedicado**: cache em Postgres é suficiente para o volume atual e evita nova dependência. Migrar para KV/Redis vira Fase 5 quando o volume justificar.
- **"Validação automática de código gerado"**: já existe parcialmente em `site-generator`; manter como está, fora do escopo do gateway.

## Entrega desta mensagem

Vou implementar **Fase 1 completa**. Fases 2–4 ficam para iterações seguintes (cada uma é uma mensagem isolada para manter diff pequeno, conforme seu engine de ultra low credit).

## Confirmação

Posso ir direto na Fase 1? Se sim, qual o custo em créditos Nexora por tipo de tarefa que você quer aplicar?
- Gerar site: **20** (já existe)
- Gerar criativo: **1** (já existe)
- Outras (clarify, chat assistant, ai-builder edit): manter como hoje?
