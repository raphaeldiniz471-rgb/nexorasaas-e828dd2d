---
name: Application Knowledge Core
description: Base de conhecimento oficial para a criação de APPLICATIONS, definindo princípios, arquitetura e regras de decisão.
type: feature
---

# NEXORA AI BUILDER — APPLICATION KNOWLEDGE CORE

Base de conhecimento oficial para todos os cérebros responsáveis pela criação de APPLICATIONS.

## 1. O QUE É UM APPLICATION
Um APPLICATION é uma solução digital funcional criada para permitir que usuários realizem tarefas, processos, operações, consultas ou atividades específicas através de uma interface. Deve ser definido pela **FUNÇÃO**, não pela aparência.

## 2. APPLICATION NÃO É SAAS
*   **APPLICATION:** Foco principal na funcionalidade.
*   **SAAS:** Foco no produto como serviço (infraestrutura, planos, cobrança, onboarding comercial).
A existência de usuários ou assinaturas não transforma automaticamente um APPLICATION em SaaS. A classificação depende do intent e contexto.

## 3. NÃO EXISTE CONTAMINAÇÃO ENTRE OS DOMÍNIOS
APPLICATION não deve herdar landing pages, pricing, planos ou blueprints de SaaS. Cada domínio possui seus próprios cérebros, conhecimentos e contratos.

## 4. PRINCÍPIO FUNDAMENTAL
O APPLICATION deve ser derivado da intenção do usuário. Fluxo:
USER REQUEST → INTENT → UNDERSTANDING → APPLICATION SPEC → ARCHITECTURE → DATABASE → BACKEND → API → SECURITY → FRONTEND → RUNTIME → QUALITY → DELIVERY.

## 5. ENTIDADES
Representam conceitos relevantes para o domínio (Task, Customer, etc.). Devem existir apenas se o aplicativo precisar delas.

## 6. ENTIDADE NÃO PODE FICAR ÓRFÃ
Cada entidade deve ter: Database, Backend, API, Security, UI, CRUD, Relations e Validation. Sem persistência ou interface, a entidade é inválida.

## 7. FRONTEND
Camada de interação funcional. Deve representar dados, ações, workflows e estados, não apenas ser esteticamente agradável.

## 8. ESTRUTURA DO FRONTEND
Pode incluir Dashboards, Listas, Kanban, etc. A estrutura deve ser escolhida pelo contexto, sem uma lista universal de abas.

## 9. REFERÊNCIA VISUAL (APPLICATION_FRONTEND_REFERENCE)
Fonte de inspiração para hierarquia e organização. **NÃO É UM TEMPLATE OU BLUEPRINT OBRIGATÓRIO.**

## 10. NAVEGAÇÃO
Deve ser coerente (bottom nav, sidebar, etc.). Escolha inteligente baseada na funcionalidade real.

## 11. ROTA INICIAL
Deve apontar para uma experiência real derivada do Frontend Contract.

## 12. BACKEND
Contém regras de negócio, APIs e autorização. Deve estar conectado ao aplicativo de fato.

## 13. DATABASE
Dados devem ter modelo, relações, ownership e persistência real vinculada ao ApplicationSpec.

## 14. SECURITY
Definição clara de ownership (USER_SCOPED, TENANT_SCOPED, GLOBAL, SYSTEM_SCOPED).

## 15. RLS
Proteção real para dados privados. Segurança efetiva, não apenas metadados.

## 16. DADOS FICTÍCIOS
Começar com dados vazios em produção. Testes usam fixtures isoladas.

## 17. EXPERIÊNCIA DO USUÁRIO
Considerar loading, empty states, error states e feedback real. Sem números falsos.

## 18. CRIATIVIDADE
Cérebros devem ir além dos exemplos. Se houver solução melhor que a referência, usá-la.

## 19. PROVENIÊNCIA
Toda decisão deve ser rastreável (User Intent -> Brain Decision -> Artifact).

## 20. REGRA CONTRA CONTAMINAÇÃO
Nunca importar estruturas de outro domínio sem validar se pertence ao domínio APPLICATION.

## 21. REGRA DE DECISÃO
Criar apenas o que é necessário para a intenção do usuário.

## 22. OBJETIVO FINAL
Criar aplicativos funcionais, seguros, escaláveis, isolados e realmente úteis.

## REGRA MESTRA
REFERENCE orienta, CONTEXTO decide, INTELIGÊNCIA adapta, CONTRATO garante. Nunca transformar conhecimento em template rígido. Cada APPLICATION é único.
