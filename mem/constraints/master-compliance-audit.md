---
name: Master Compliance Audit
description: Briefing do Discovery é contrato; auditoria mestre valida e auto-corrige nicho/módulos/tabelas/menus/copy/imagens antes de entregar
type: constraint
---
As respostas do Discovery Wizard formam o Documento Mestre de Requisitos e são contrato de desenvolvimento. Nenhum cérebro (landing, dashboards, banco, front, back, IA, auth, APIs, design, componentes) pode contrariar. Após a geração, `runMasterComplianceAudit` em `src/lib/master-compliance-audit.server.ts` compara spec×briefing, remove itens de outros nichos (menus, tabelas, widgets), reescreve landing contaminada via copywriter e anexa relatório MASTER_COMPLIANCE ao pipeline. Regra `master_compliance` em `src/lib/saas-brain-directive.ts`. Executado em `saas-pipeline.server.ts` logo após o copywriter.
