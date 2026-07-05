## Contexto

A engine já cobre grande parte do que foi pedido:
- `system-blueprint.server.ts` — planner universal, nicho, design próprio, páginas obrigatórias.
- `system-spec.server.ts` + `system-spec-local-engine.server.ts` — SystemSpec detalhado.
- `system-spec-completeness.server.ts` / `system-spec-validator.server.ts` — validação parcial.
- `site-brand-engine.server.ts`, `site-design-engine.server.ts` — identidade visual variada.
- `quality-agent.ts`, `site-autofix.ts` — correção automática pós-geração.

Falta: (1) uma **biblioteca de nichos** que o planner consulte ANTES de chamar a IA e (2) uma camada de **validação de completude por nicho** (telas conectadas, DB coerente, links vivos) que rode DEPOIS. Nenhum arquivo existente será reconstruído — só extensões cirúrgicas.

## Escopo (menor diff possível)

**1. Nova biblioteca de nichos** — `src/lib/niche-library.server.ts` (~250 linhas, dado único)
- Catálogo de 25+ nichos (clínica, restaurante, academia, pet shop, barbearia, salão, imobiliária, oficina, escola, condomínio, jurídico, contábil, RH, e-commerce, marketplace, CRM, ERP, delivery, hotel, agência, curso, comunidade, SaaS B2B, IA/automação, marketing).
- Para cada um: `entities[]`, `modules[]`, `pages[]` (slug/tipo/seções), `kpis[]`, `charts[]`, `integrations[]`, `navigation[]`, `mood/font/density` sugeridos.
- Função `detectNiche(prompt)` — regex + palavras-chave, devolve `NichePack | null`.
- Função `nichePackToDirective(pack)` — texto pronto para injetar no system prompt.

**2. Hook no planner** — `system-blueprint.server.ts` (+8 linhas)
- Antes do `aiGateway.generate`, chamar `detectNiche(prompt)` e concatenar `nichePackToDirective` ao system. A IA passa a receber entidades/telas/KPIs reais do domínio como **restrições obrigatórias**, não como sugestões.

**3. Validador de completude por nicho** — `src/lib/spec-niche-validator.server.ts` (~150 linhas)
- Recebe `Blueprint + SystemSpec + NichePack`.
- Checa: cobertura de entidades essenciais do nicho, navegação sem órfãos, cada `route` tem página, cada página tem `sections` não-vazias, cada entidade tem tela de listagem/detalhe, tabelas do DB batem com módulos.
- Devolve `{ ok, gaps: string[], suggestions: string[] }`.

**4. Hook no orquestrador** — `site-orchestrator.server.ts` (+15 linhas)
- Após gerar spec, roda o validador. Se `gaps.length > 0`, chama uma segunda passagem no gerador com as `suggestions` (auto-refino, sem interação com o usuário). Log no `nexora_health_fix_log`.

**5. Registro de aprendizado** — reaproveita `system_learning_patterns` (já existe)
- Grava padrões que passaram no validador (kind="niche_success") e que falharam (kind="niche_gap"). O próximo blueprint desse nicho ganha peso maior nas sugestões.

## Fora do escopo (evitar reconstrução)

- NÃO reescrever blueprint planner nem SystemSpec engine.
- NÃO mexer no site-generator.functions.ts (1376 linhas) — herda o spec enriquecido de graça.
- NÃO criar novas rotas/UI — melhoria transparente ao usuário final.
- NÃO alterar schema do Supabase (usa `system_learning_patterns` existente).

## Entrega

- 2 arquivos novos (`niche-library.server.ts`, `spec-niche-validator.server.ts`).
- 2 arquivos com edições cirúrgicas (`system-blueprint.server.ts`, `site-orchestrator.server.ts`).
- Zero migrations.
- Zero mudanças em UI.

Se o resultado provar limitado, uma **fase 2** posterior pode: adicionar migração automática de schema por nicho, gerar dados-semente para demo, expandir catálogo para 50+ nichos. Faço isso apenas depois de você validar a fase 1 rodando.

Confirma prosseguir com essa fase 1?