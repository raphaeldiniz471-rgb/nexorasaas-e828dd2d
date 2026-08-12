# Plano de Ação: NEXORA — EXECUÇÃO OFICIAL DA FASE 3 (STRESS TEST)

Este plano detalha a execução do Stress Test Forense 360° para validar a estabilidade e pureza do Nexora AI Builder, processando 1.000 projetos (APPLICATION e SaaS) com detecção e auto-correção de causas raiz.

## 1. Preparação e Snapshot da Arquitetura
- Registrar versões atuais: `builderVersion`, `systemSpecVersion`, etc.
- Criar snapshot da arquitetura em `mem://features/nexora-phase-3-snapshot.md`.
- Garantir isolamento do ambiente (uso de `test-` prefixes nos projectIds).

## 2. Execução do Stress Test (1.000 Projects)
- Executar `src/lib/phase3-stress-test.functions.ts` via Shell/Node para materializar 1.000 projetos variados.
- **Categorias:** CRM, Financeiro, Clínica, Restaurante, Agenda, RH, etc.
- **Complexidade:** Distribuir entre simples, médio e complexo (com RLS, Multi-tenant, API).
- **Variação de Prompts:** Curtos, longos, objetivos e detalhados.

## 3. Auditoria de Proveniência e Pureza 360°
- Para cada projeto, rastrear `projectId`, `traceId`, `intent`.
- Validar `TraceEvidence` em cada artefato (createdByBrain, sourceRule, provenance).
- **Gate de Pureza:** Bloquear qualquer APPLICATION que contenha elementos comerciais (landing, pricing, SaaS blueprints) sem solicitação explícita.

## 4. Protocolo de Causa Raiz e Auto-Correção
- Ao detectar falha:
  1. Preservar evidência (trace, logs, spec).
  2. Identificar `FIRST_CREATION_POINT` e `ROOT_CAUSE`.
  3. Corrigir a causa estrutural no módulo/brain responsável.
  4. Executar regressão e retomar o teste.

## 5. Auditoria de Contaminação Inversa
- Garantir que projetos SaaS não recebam indevidamente regras ou UI de Application.
- Verificar isolamento bidirecional.

## 6. Limpeza e Shadow Artifact Audit
- Validar Gate `B6.3` para garantir que artefatos `.js` não mascarem o código `.ts`.
- Executar limpeza automática de artefatos obsoletos.

## 7. Relatório Final e Aprovação
- Gerar `PHASE 3 — FINAL FORENSIC STRESS TEST REPORT`.
- Critérios de Aprovação: 0 falhas críticas, 0 contaminações inesperadas, 0 artefatos sem proveniência.

## Detalhes Técnicos
- **Módulo Central:** `src/lib/phase3-stress-test.functions.ts`.
- **Auditor:** `src/lib/project-context-contamination-auditor.server.ts`.
- **Quality Gate:** `src/lib/project-quality-gate.server.ts`.
- **Database:** Tabelas `project_runtime_states` e `architectural_knowledge`.
