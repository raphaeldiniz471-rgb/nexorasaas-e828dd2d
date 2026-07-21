## Banco Inteligente de Referências Visuais (Visual Reference Bank)

Memória visual permanente que inspira (nunca copia) a criação de SaaS. Cresce continuamente, com análise automática por IA, categorização, curadoria de qualidade e diversidade.

### Componentes

**1. Schema (migration)**
- `nexora_visual_references`: `id`, `image_url`, `storage_path`, `source` (`user_upload`|`ai_generated`|`seed`), `category` (enum text: landing, dashboard, crm, erp, finance, agenda, marketplace, health, gym, education, restaurant, hotel, petshop, login, signup, settings, profile, reports, tables, charts, cards, forms, components, mobile, desktop, other), `niche`, `device` (`mobile`|`desktop`|`tablet`), `analysis jsonb` (style, typography, spacing, hierarchy, layout, palette, components, ux_patterns, navigation, professionalism, identity, responsiveness), `palette text[]`, `tags text[]`, `quality_score numeric(3,2)`, `diversity_hash text` (perceptual/style fingerprint), `embedding vector(1536)` (opcional p/ busca semântica), `status` (`active`|`rejected`|`duplicate`), `created_at`, `updated_at`.
- GRANTs: `authenticated` SELECT; `service_role` ALL. RLS: leitura autenticada; escrita apenas service_role.
- Índices: `(category)`, `(niche)`, `(quality_score desc)`, GIN em `tags`.
- Storage bucket privado `nexora-visual-refs` (imagens geradas + uploads).

**2. Motor (`src/lib/visual-reference-bank.server.ts`)**
- `analyzeReference(imageUrl)` — chama Lovable AI Gateway (`google/gemini-3-flash-preview`, JSON schema) para extrair `analysis`, `category`, `niche`, `palette`, `tags`, `quality_score`, `diversity_hash`.
- `ingestReference({ imageUrl, source })` — pipeline: análise → quality gate (`quality_score >= 0.75`, sem "amateur/cluttered/broken") → checagem de similaridade (`diversity_hash` + palette overlap; se >0.9 match e categoria já tem ≥5 refs, marca `duplicate`) → insert.
- `findReferences({ niche, category, style, limit })` — consulta priorizando qualidade + fit, retorna URLs + análise. Nunca retorna binário para o LLM.
- `expandLibrary({ category, niche, count })` — se `active` < threshold (ex.: 6 por par category×niche), gera novas via `openai/gpt-image-2` com prompts variando layout/paleta/estilo, salva no bucket, roda `ingestReference({ source: "ai_generated" })`.
- `runLibraryTick()` — job idempotente: detecta pares carentes, chama `expandLibrary`, cataloga.

**3. Server functions (`src/lib/visual-reference-bank.functions.ts`)**
- `ingestVisualReference` (auth admin): recebe URL/base64, roda pipeline.
- `queryVisualReferences` (auth): filtros `{niche, category, style, limit}`.
- `tickVisualReferenceExpansion` (auth admin): dispara `runLibraryTick`.

**4. Hook público (`src/routes/api/public/hooks/visual-reference-tick.ts`)**
- Endpoint protegido por `NEXORA_RENDER_SECRET` para cron externo chamar `runLibraryTick`.

**5. Integração com o cérebro SaaS**
- Em `src/lib/saas-pipeline.server.ts` (agente de design/UI): antes de compor blueprint, chamar `findReferences({ niche, category, style })` e injetar bloco `===== VISUAL REFERENCES` no prompt com metadados (analysis + tags), **URLs apenas como memória**, com instrução explícita "inspiração, nunca cópia literal".
- Regra nova em `SAAS_BRAIN_RULES` (`visual_reference_bank`): consultar banco, priorizar diversidade, nunca copiar, respeitar identidade do wizard.
- Memória: `mem/features/visual-reference-bank.md` + entrada em `mem/index.md`.

### Fluxo

```text
Upload / geração ─▶ analyzeReference (IA) ─▶ quality gate ─▶ diversity check
                                         │
                                         ├─ reject (baixa qualidade / duplicata)
                                         └─ insert (active)
                                                 │
Criação de SaaS ─▶ findReferences(niche,category,style) ─▶ prompt do UI Agent
                                                       │
Tick periódico ─▶ pares carentes ─▶ expandLibrary(gpt-image-2) ─▶ ingest loop
```

### Regras invioláveis

- Preserva 100% das referências existentes; só adiciona.
- Nunca expõe URLs de referência ao usuário final; uso interno do cérebro.
- Nunca copia layout/componentes literalmente — apenas inspiração.
- Respeita `user_answers_source_of_truth`: identidade/paleta/estilo do wizard vencem sobre o banco.
- Sem chaves privadas expostas; Lovable AI Gateway (`LOVABLE_API_KEY`) no server.

### Detalhes técnicos

- Análise via Lovable AI Gateway multimodal (`image_url` block) + `response_format` json.
- `diversity_hash`: string composta (dominant_palette + layout_signature + density) para bloqueio rápido; complementar por comparação de palette (Jaccard) e tags.
- Geração de novas refs: prompts derivados do `SAAS_NICHE_BLUEPRINTS` + variação randômica (mulberry32) de estilo/paleta/composição.
- Storage: `supabase.storage.from('nexora-visual-refs').upload(...)` server-side; URL assinada apenas para uso interno do agente.
- Aprendizado: cada seleção usada em projeto registra em `nexora_learning_events` (reuso peso +) e reforça `quality_score` (bump pequeno).
