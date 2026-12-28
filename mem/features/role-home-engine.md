---
name: Role Home Engine (missão operacional)
description: Home de cada perfil derivada da missão do papel (objetivo, CTA, painel, blocos), nunca dos módulos; gate ROLE_EXPERIENCE_SHARED_HOME na origem
type: feature
---
`src/lib/role-home-engine.server.ts` é a única fonte da Home por perfil.

Cadeia: **Perfil → Autoridade → Responsabilidades → Jornada → Objetivo → Ação mais frequente → Prioridade → Contexto do negócio**. Nunca "módulos disponíveis".

- `MISSIONS` (regex por papel: professor, coach, médico, corretor, vendedor, recepção, financeiro, gestor, admin, aluno, atleta, paciente, cliente, funcionário) + `AUTHORITY_FALLBACK` para perfis personalizados (missão nasce dos termos do próprio papel).
- `buildRoleHomeBlueprint()` gera rota inicial, título, subtítulo, objetivo, intent, CTA principal/secundário, painel principal, layout, prioridade e foco.
- `buildRoleHomeBlocks()` gera atividade recente, próximos passos e recomendações.
- `ensureUniqueHomeSlugs()` desambigua missões próximas por papel.
- `auditRoleHomeIsolation()` roda DENTRO de `buildRoleExperienceManifests` (antes da auditoria final) e lança `RoleHomeIsolationError` (`ROLE_EXPERIENCE_SHARED_HOME`) se dois perfis compartilharem rota, objetivo, CTA principal ou painel.

`role-experience-engine.server.ts` consome o blueprint (navegação, página inicial, onboarding, jornada, signature) e preenche cards/widgets/KPIs/atalhos/notificações da Home a partir do que o perfil realmente pode ver.
Testes: `src/lib/role-home-engine.test.ts`.
