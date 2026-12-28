# Plano de Auditoria e Correção Forense 360° — Fase 2: Eliminação de Contaminação

O objetivo desta fase é eliminar estruturalmente as fontes de contaminação comercial em projetos de tipo `application`, corrigindo contratos arquiteturais e garantindo comportamentos determinísticos entre `APPLICATION` e `SAAS`.

## Mudanças Técnicas

### 1. Niche Library (`src/lib/niche-library.server.ts`)
- **Isolamento de Conhecimento:** Modificar o loop de inicialização da `NICHE_LIBRARY` para que a função `_stdLanding` (que injeta seções de marketing) seja pulada ou substituída por um objeto vazio se o nicho for carregado para um contexto `application`.
- **Separação Funcional vs Comercial:** Garantir que o backfill de dados obrigatórios não force componentes comerciais em aplicativos.

### 2. UI Intent Composer (`src/lib/ui-intent-composer.server.ts`)
- **Landing Policy:** Alterar `landingEnabled` para ser `false` por padrão.
- **Lógica Determinística:** Implementar regra explícita: `intent === "application"` resulta em `landingEnabled = false`, a menos que haja uma solicitação explícita do usuário (proveniência `USER_REQUEST`).
- **Eliminação de Inferências:** Remover lógicas que transformam "ausência de instrução" em "ativação de landing".

### 3. Creative Brain (`src/lib/creative-brain.server.ts`)
- **Brain Mode:** Introduzir verificações de intenção antes da geração de conteúdos narrativos.
- **Application UI Mode:** Garantir que, para projetos `application`, o cérebro opere focando em UI funcional (dashboards, workflows, CRUD) e não em narrativa de marketing.
- **Bloqueio de Seções:** Impedir a geração automática de seções como `pricing`, `sales CTA` e `marketing hero` para aplicativos.

### 4. SaaS Pipeline (`src/lib/saas-pipeline.server.ts`)
- **Strategy Agent:** Tornar o `initialScope` ciente da intenção. Projetos `application` não devem incluir "landing pública" no escopo inicial.
- **Niche Knowledge Agent:** Reforçar o guard de isolamento para evitar qualquer vazamento de blueprints SaaS em aplicativos.

### 5. UI Composer (`src/lib/ui-composer.server.ts`)
- **R24 Layer Hardening:** Refinar a camada de contrato R24 para que não injete páginas de marketing em projetos `application`.
- **Rastreabilidade de Proveniência:** Garantir que toda página injetada tenha sua origem (`meta.origin`) e proveniência corretamente marcadas.

## Verificação e Auditoria Final
- **Testes de Regressão:** Validar que projetos `saas` continuam gerando landings comerciais corretamente.
- **Testes de Isolamento:** Criar projetos `application` (Task Manager, CRM Interno) e verificar se o `Contamination Auditor` retorna score zero de marketing.
- **Intent Integrity:** Verificar se a intenção permanece imutável do prompt até a materialização.
