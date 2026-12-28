- Nexora Talk Core: módulos puros finalizam todo turno de voz; gateway-health pausa por 5 min somente após 402, enquanto 403 é erro de acesso — evita alegar créditos sem evidência.
- `orchestrator.ts` é o orquestrador único de guardiões: unidades criadas sob demanda, concorrência/orçamento/profundidade limitados, anti-ciclo, cache só de resultado verificado — evita sistemas de agentes paralelos por módulo e tempestade de subtarefas.
- Integration adapters supervise reads/planning with zero retries and request-local cache; existing executors retain mutation authority — prevents repeated side effects.
- Monitor reads require an authenticated owner role before privileged queries and expose only allowlisted telemetry — prevents cross-user content disclosure.

- Escritório do proprietário: `office.ts` (puro) deriva avatares só das fontes de `readMonitor`; sem fonte = "planejado" — evita atividade simulada.
