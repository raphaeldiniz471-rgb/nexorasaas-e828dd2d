---
name: Runtime Cache Consistency (B7.2)
description: Cache do Business Runtime valida cacheVersion + specSignature + defsSignature antes de servir; TTL é apenas GC, nunca autoridade.
type: feature
---
Autoridade de consistência do cache do `BusinessRuntime`:

- Registry: `src/lib/business-runtime-cache-version.server.ts` exporta `getRuntimeCacheVersion(projectId)` e `incrementRuntimeCacheVersion(projectId)` (contador monotônico por projeto + global).
- Factory (`src/lib/business-runtime-factory.server.ts`) só devolve cache quando `cacheVersion === getRuntimeCacheVersion(projectId)` E (`specSignature`, `defsSignature`) batem. TTL (`60_000ms`) atua exclusivamente como GC.
- `invalidateBusinessRuntimeCache(projectId?)` remove entrada E incrementa a versão — garante que instâncias com cache local (worker, closure) rejeitem na próxima leitura.
- Gate `src/lib/runtime-cache-consistency-gate.server.ts` (códigos: `CACHE_WITHOUT_VERSION_CHECK`, `CACHE_WITHOUT_SIGNATURE_VALIDATION`, `CACHE_INVALIDATION_PATH_MISSING`, `TTL_USED_AS_AUTHORITY`) roda como agente `runtime_cache_consistency` no `saas-pipeline.server.ts` e é obrigatório para `production_ready` no orquestrador.
- Complementa B6.1: B6.1 garante que mutações chamem `invalidateBusinessRuntimeCache`; B7.2 garante que o próprio cache não sirva estado obsoleto mesmo se um caller esquecer.
- Testes: `src/lib/__tests__/runtime-cache-consistency.test.ts` (5 testes).
