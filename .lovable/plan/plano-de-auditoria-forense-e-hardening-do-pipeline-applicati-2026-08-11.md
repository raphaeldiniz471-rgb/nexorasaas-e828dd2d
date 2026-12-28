# Plano de Auditoria Forense e Hardening do Pipeline APPLICATION

Este plano visa garantir que a Nexora materialize aplicativos funcionais full-stack (`projectIntent = APPLICATION`) de forma atômica, persistente e sem interferência ou "drift" para o modo SaaS.

## Etapas de Implementação

1. **Persistent Intent Lock (Dispatcher & Pipeline)**
   - Refatorar `src/lib/project-pipeline-dispatcher.server.ts` para capturar e injetar o intent persistente do `initialSpec`.
   - Garantir que `src/lib/saas-pipeline.server.ts` utilize este intent injetado como autoridade única, repassando-o para todos os agentes downstream e mensagens de erro.

2. **Refinamento da Classificação e Normalização**
   - Atualizar `src/lib/project-intent-classifier.ts` para suportar melhor o reconhecimento de termos em português como "aplicativo" sem drift para SaaS.
   - Ajustar `normalize` em `src/lib/system-spec.functions.ts` e `toProjectType` em `src/lib/project-quality-gate.server.ts` para garantir consistência total na categorização `application`.

3. **Isolamento de Auditoria (Quality Gate)**
   - Corrigir `src/lib/project-saas-layers-auditor.ts` para que a "Regra 24" (3 camadas obrigatórias) seja aplicada EXCLUSIVAMENTE a projetos SaaS. Projetos `application` devem seguir o blueprint de camada única (`product`).
   - Ajustar `src/lib/project-auditor.ts` para que verificações de "SaaS incompleto" (falta de landing page, botões de login/cadastro na landing) não bloqueiem projetos `application`.

4. **Validação Forense (Playwright)**
   - Executar teste end-to-end com o projeto **TaskFlow** para confirmar:
     - Bypass real do `SaasDiscoveryWizard`.
     - Materialização de páginas de dashboard/app sem exigência de landing page.
     - Persistência do `projectIntent` no banco de dados.

## Detalhes Técnicos

- **Arquitetura:** `APPLICATION` utiliza `blueprint.layers = ["product"]`, enquanto `SAAS` utiliza `["marketing", "auth", "product"]`.
- **Atomicidade:** A materialização agora ocorre em um único ciclo `Prompt -> Spec -> materialização -> Quality Gate`, eliminando race conditions de versões.
- **Segurança:** Mantida a integridade do RLS e isolamento de tenant mesmo no modo simplificado de aplicativo.
