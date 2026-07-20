---
name: SaaS Engineering Completeness
description: Todo SaaS gerado é produto de produção completo — nunca protótipo, sem TODOs, sem stubs, sem "implemente aqui".
type: constraint
---
Regra permanente do Criador de SaaS da Nexora — engenheiro sênior autônomo.

Proibido:
- Entregar apenas UI/mock sem backend, banco, auth, regras de negócio, permissões, validações, integrações.
- Deixar TODO, placeholder, "implemente depois", função vazia, endpoint fake ou dado mockado quando o nicho exige real.
- Chaves privadas em código; hardcode de segredos; queries sem RLS; input sem validação server-side (Zod).
- Ignorar SEO, acessibilidade, performance (LCP<2.5s, INP<200ms), segurança (SQLi/XSS/CSRF/IDOR/SSRF).

Obrigatório em cada projeto:
- Frontend + backend + banco + APIs + auth + integrações + regras + painel admin + área cliente + testes + docs, cada linha escrita.
- Stack quando aplicável: TypeScript, React, TanStack Start, Tailwind, shadcn/ui, PostgreSQL (Supabase), Drizzle/Prisma, REST, JWT, Redis, Docker, Stripe, Mercado Pago, OpenAI/Gemini/Anthropic, webhooks, cache, filas, monitoramento, logs, auditoria.
- Arquitetura modular, multi-tenant quando o nicho exigir, lazy loading, code splitting.
- Migrations + GRANTs + RLS em toda tabela pública; seeds determinísticos via entity-seed-generator quando IA não devolve seed.records.

**Why:** o Criador de SaaS entrega produto real pronto para produção, não protótipo — qualidade de equipe sênior.
**How to apply:** integrado em `SAAS_BRAIN_RULES.engineering` (`src/lib/saas-brain-directive.ts`) e injetado em todo prompt do saas-pipeline.
