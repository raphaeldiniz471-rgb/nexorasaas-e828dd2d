---
name: Copy Fidelity — Landing SaaS
description: Toda copy da landing vem exclusivamente das respostas do Discovery Wizard; auditoria de fidelidade bloqueante
type: constraint
---
Nenhuma palavra da landing pode ser escrita antes de interpretar TODAS as respostas do briefing: nome, nicho, problema, público, objetivo, diferenciais, funcionalidades escolhidas, posicionamento, tom, benefícios. Headline = objetivo + problema; subtítulo = solução via funcionalidades selecionadas; benefícios/features/CTAs derivam apenas do briefing. Zero copy genérica, zero menção a outro nicho, zero funcionalidade não solicitada. Auditoria `auditCopyFidelity` em `src/lib/saas-landing-copywriter.server.ts` reconstrói/limpa a landing se falhar. Regra `copy_fidelity` em `src/lib/saas-brain-directive.ts`.
