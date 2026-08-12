# NEXORA AI BUILDER — FORENSIC 360° AUDIT (FASE 1: INVENTÁRIO E DIAGNÓSTICO)

## 1. Inventário da Arquitetura
- **Engine Central**: `saas-pipeline.server.ts` e `application-engine.server.ts`.
- **Intents Suportados**: `saas`, `application`, `website`, `marketplace`, `internal`, `ecommerce`.
- **Governança**: `architectural-knowledge.server.ts` (Tabela `architectural_knowledge`).
- **Compositores**: `ui-composer.server.ts` e `ui-intent-composer.server.ts`.

## 2. Diagnóstico de Contaminação
- **FIRST_CREATION_POINT (Marketing)**: `niche-library.server.ts` via função `_stdLanding`. Esta função injeta automaticamente dados de landing page em nichos que não possuem definição explícita, contaminando o `NichePack` antes mesmo da classificação do intent.
- **Risco de UI**: `ui-intent-composer.server.ts` define `landingEnabled: md.landing?.enabled !== false`. Como o Documento Mestre para novos projetos costuma ter esse campo como indefinido, o sistema assume `true`, injetando seções de landing em `APPLICATION`.
- **Risco de Cérebro**: `creative-brain.server.ts` chama `orderLandingBlocks` e `heroCopy` sempre que existe um intent válido, sem verificar se o intent `application` deveria ignorar esses blocos.

## 3. Auditoria do Banco de Dados
- **architectural_knowledge**: Possui 8 regras ativas. As regras `FORBIDDEN` para `application` são claras (`SaaS commercial blueprint`, `SaaS marketing sections`), mas dependem da execução correta do auditor.
- **nexora_brain_blueprints**: Tabela vazia no ambiente atual, indicando que os blueprints são majoritariamente definidos em código (server-side).

## 4. Matriz de Contaminação (Diagnóstico Preliminar)

| CAMADA | STATUS | CONTAMINAÇÃO | CAUSA | RISCO |
| :--- | :--- | :--- | :--- | :--- |
| **Niche Library** | FAIL | HIGH | `_stdLanding` injeta marketing em todos os nichos | Contaminação da especificação base |
| **UI Composer** | WARNING | MEDIUM | R24 fix protege contra injeção de páginas, mas não contra blocos internos | Injeção de seções SaaS em páginas legítimas |
| **Intent Classifier** | PASS | ZERO | Detecta corretamente "application" | Baixo |
| **Quality Gates** | PASS | ZERO | Regra B6.3 e Auditor V3 ativos | Bloqueia entrega se score > 60 |
| **Cérebros** | WARNING | MEDIUM | `creative-brain` gera copy de landing para qualquer intent | Inconsistência narrativa |

## 5. Plano de Ação (Próxima Fase)
1. **Refatorar `niche-library.server.ts`**: Impedir a injeção automática de `landing` em `_stdLanding` para intents não-comerciais.
2. **Hardening no `ui-intent-composer.server.ts`**: Alterar `landingEnabled` para ser `false` por padrão se o intent for `application`.
3. **Isolamento no `creative-brain.server.ts`**: Condicionar a geração de seções de landing ao intent do projeto.

---
**NEXORA_AUDIT_360_PHASE1 = COMPLETO**
