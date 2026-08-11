# Plano de Correção Arquitetural: Nexora Pipeline Hardening (P6)

Resolver definitivamente os bloqueios `PIPELINE_BLOCK_DELIVERY` causados por falhas de invalidação de cache durante a criação e evolução de projetos, garantindo que benchmarks e produção sigam fluxos atômicos e isolados.

## Análise de Causa Raiz
1.  **Divergência de Invalidação**: Arquivos de benchmark/teste alteram o banco de dados diretamente via `supabaseAdmin` sem invocar as funções oficiais de invalidação (`invalidateBusinessRuntimeCache`), disparando o gate estático `runtime-cache-invalidation-gate.server.ts`.
2.  **Order of Operations**: O pipeline oficial incrementa a versão da spec, mas o gate de qualidade roda *antes* da sincronização final do runtime, criando um gap onde a spec é nova mas o runtime é velho.
3.  **Falsos Positivos**: O scanner estático incluía arquivos de governança na auditoria de produção, mesmo quando eles realizavam mutações legítimas para fins de teste.

## Etapa 1 — Isolamento Absoluto do Scanner Estático
Refatorar `src/lib/runtime-cache-invalidation-gate.server.ts` para garantir que arquivos de benchmark sejam completamente ignorados pela auditoria de produção, eliminando a "falsa mutação sem invalidação".

## Etapa 2 — Alinhamento dos Benchmarks com o Fluxo Oficial
Atualizar `src/lib/p5-e2e-test.server.ts` e `src/lib/universal-benchmark-test.server.ts` para utilizarem o mecanismo oficial de invalidação e sincronização. Eles não devem apenas "escrever no banco", devem "evoluir o runtime".

## Etapa 3 — Atomicidade no Pipeline de Produção
Corrigir a ordem de execução em `src/lib/system-spec.functions.ts` para garantir que a invalidação ocorra no momento exato da persistência, evitando que o `Quality Gate` veja um estado inconsistente.

## Detalhes Técnicos (Para Desenvolvedores)
1.  **`runtime-cache-invalidation-gate.server.ts`**:
    *   Mover o filtro `GOVERNANCE_FILE` para o nível de carregamento (`loadSources`) para evitar que o conteúdo sequer seja analisado.
2.  **`p5-e2e-test.server.ts`**:
    *   Substituir a mutação direta de `project_runtime_states` e `system_specs` por chamadas à `incrementSystemSpecVersion` e `setRuntimeSpecVersion`.
3.  **`universal-benchmark-test.server.ts`**:
    *   Garantir que cada nicho testado execute o ciclo completo `Spec -> Invalidate -> Sync`.
4.  **`system-spec.functions.ts`**:
    *   Consolidar a sincronização do runtime *antes* da chamada do `enforceProjectQualityGate` na fase de materialização.

## Validação (Automática)
1.  Executar `P5 E2E Test` via UI: deve retornar `DELIVERED`.
2.  Executar `Universal Benchmark` (pelo menos 1 nicho): deve passar sem disparar `PIPELINE_BLOCK_DELIVERY`.
3.  Verificar logs do `runtime-cache-invalidation-gate`: não deve haver findings para arquivos `-test.server.ts`.
