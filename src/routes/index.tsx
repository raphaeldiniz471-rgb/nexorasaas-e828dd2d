<div className="hidden">Execute esta instrucao no projeto: PROMPT — AUDITORIA FORENSE DO FLUXO DE GERAÇÃO E DELIVERY

Execute uma investigação completa no sistema atual da Nexora para descobrir exatamente como funciona o fluxo de geração de projetos, desde a entrevista até a liberação final do projeto.

NÃO faça alterações estruturais nesta etapa.

NÃO tente corrigir os erros encontrados.

NÃO crie novas rotas.

NÃO altere o Quality Gate.

NÃO altere o Delivery Gate.

NÃO faça bypass de nenhuma validação.

O objetivo desta etapa é exclusivamente descobrir, mapear e documentar o fluxo real atual do sistema.

---

1. MAPEAR O FLUXO COMPLETO

Descobrir o fluxo real executado quando um usuário cria um novo projeto:

USER
↓
INTERVIEW
↓
INTERVIEW ENGINE
↓
REQUIREMENT EXTRACTION
↓
PROJECT SPECIFICATION
↓
PROJECT ARCHITECTURE
↓
DATABASE
↓
BACKEND
↓
FRONTEND
↓
ROUTES
↓
COMPONENTS
↓
FRONTEND MANIFEST
↓
QUALITY GATE
↓
OFFICIAL COMPOSITION
↓
DELIVERY GATE
↓
FINAL PROJECT

Identificar quais etapas realmente existem e quais são apenas conceitos definidos no código.

---

2. DESCOBRIR A ORIGEM DAS ROTAS OBRIGATÓRIAS

Investigar especificamente por que o sistema está exigindo:

dashboard/$id
dashboard/auditoria
crm/$id
crm/novo
crm/$id/editar
crm/auditoria

Descobrir:

- onde essas rotas são declaradas;
- qual arquivo as define;
- qual função as gera;
- qual módulo as considera obrigatórias;
- se vêm da Nexora;
- se vêm da Project Specification;
- se vêm do template;
- se vêm do Frontend Manifest;
- se vêm do Quality Gate;
- se vêm do Delivery Gate;
- se vêm de um schema;
- se vêm de uma lista hardcoded;
- se são herdadas de um projeto anterior;
- se são geradas dinamicamente.

Não assumir a origem.

Encontrar a origem real no código.

---

3. TRACE COMPLETO DAS SEIS ROTAS

Para cada rota:

dashboard/$id
dashboard/auditoria
crm/$id
crm/novo
crm/$id/editar
crm/auditoria

mostrar o caminho completo:

ORIGEM
↓
SPECIFICATION
↓
ROUTE GENERATOR
↓
PHYSICAL FILE
↓
ROUTE DISCOVERY
↓
MANIFEST
↓
QUALITY GATE
↓
DELIVERY GATE

Identificar em qual etapa ela se torna "obrigatória".

---

4. DIFERENCIAR NEXORA E PROJETO GERADO

Verificar se existe separação real entre:

NEXORA PLATFORM

e

GENERATED PROJECT

Descobrir se:

- regras internas da Nexora vazam para projetos gerados;
- rotas da Nexora são copiadas para projetos;
- manifests são compartilhados;
- System Specification é compartilhada;
- Business Runtime é compartilhado;
- Quality Gates usam regras globais;
- templates internos são aplicados automaticamente;
- módulos obrigatórios da Nexora são tratados como obrigatórios no projeto gerado.

Documentar qualquer vazamento encontrado.

---

5. PROJECT SPECIFICATION

Descobrir exatamente como a Project Specification é criada.

Verificar:

- quem cria;
- onde é armazenada;
- quais campos possui;
- como páginas são definidas;
- como módulos são definidos;
- como requisitos são transformados em páginas;
- como requisitos novos são adicionados;
- como requisitos removidos são tratados;
- como alterações do usuário são propagadas.

Descobrir se existe:

Project Required Pages

ou se o sistema utiliza uma lista global.

---

6. FRONTEND MANIFEST

Descobrir:

- quem gera o Frontend Manifest;
- de onde ele lê as páginas;
- como detecta rotas físicas;
- como normaliza rotas dinâmicas;
- como identifica "$id";
- como identifica páginas de auditoria;
- onde o manifesto é armazenado;
- quando ele é regenerado;
- se existe cache;
- como o cache é invalidado;
- se existe versionamento;
- se existe estado persistente;
- se existe risco de manifesto antigo.

---

7. ROUTE DISCOVERY

Investigar o mecanismo responsável por descobrir rotas físicas.

Verificar:

- diretórios analisados;
- extensões aceitas;
- arquivos ignorados;
- convenções de nomes;
- rotas dinâmicas;
- aliases;
- imports;
- arquivos ".ts";
- arquivos ".tsx";
- arquivos ".js";
- arquivos ".jsx";
- shadow imports;
- arquivos compilados;
- rotas registradas manualmente.

Descobrir se a descoberta está olhando para o projeto correto.

---

8. QUALITY GATE

Mapear exatamente o funcionamento do Quality Gate.

Descobrir:

- quais validações executa;
- quais páginas considera obrigatórias;
- de onde vêm essas páginas;
- se utiliza Project Specification;
- se utiliza Frontend Manifest;
- se utiliza System Specification;
- se utiliza estado persistido;
- se utiliza cache;
- se possui regras hardcoded.

Registrar a cadeia de dependências.

---

9. DELIVERY GATE

Mapear exatamente:

Quality Gate
↓
Official Composition
↓
Delivery Gate

Descobrir:

- quem chama quem;
- quais arquivos participam;
- quais condições bloqueiam a entrega;
- como "frontend_manifest_pages_missing" é calculado;
- qual conjunto é usado como esperado;
- qual conjunto é usado como materializado;
- onde ocorre a comparação.

Identificar a função exata responsável por produzir:

frontend_manifest_pages_missing

---

10. CACHE E INVALIDAÇÃO

Investigar todos os caches envolvidos.

Procurar por:

- runtime cache;
- frontend cache;
- manifest cache;
- specification cache;
- business runtime cache;
- route discovery cache;
- test cache;
- build cache.

Descobrir:

QUEM CRIA
↓
QUEM LÊ
↓
QUANDO ATUALIZA
↓
QUANDO INVALIDA
↓
QUEM PODE FICAR OBSOLETO

---

11. SHADOW IMPORTS

Verificar se existem múltiplas versões dos mesmos módulos.

Procurar especificamente por:

- ".js" ao lado de ".ts";
- ".jsx" ao lado de ".tsx";
- builds antigos dentro de "src";
- imports apontando para arquivos compilados;
- módulos duplicados;
- versões antigas do Quality Gate;
- versões antigas do FrontendEngine;
- versões antigas do Manifest Generator.

Documentar qualquer divergência.

---

12. LOOP DE REPARO

Descobrir se existe um sistema automático de reparo.

Mapear:

ERROR
↓
ROOT CAUSE ANALYSIS
↓
PATCH
↓
REBUILD
↓
TEST
↓
GATE

Descobrir se o sistema pode entrar em loop.

Verificar se:

PATCH
↓
CACHE INVALIDATION
↓
REGENERATION

realmente acontece.

---

13. TESTE FORENSE CONTROLADO

Criar uma execução controlada de um projeto simples chamado:

FlowAuditTest

O projeto deve possuir somente:

- uma homepage;
- uma página de dashboard;
- uma página simples de configurações.

Não adicionar CRM.

Não adicionar financeiro.

Não adicionar projetos complexos.

O objetivo é observar:

Interview
↓
Specification
↓
Routes
↓
Manifest
↓
Quality Gate
↓
Delivery Gate

Descobrir se mesmo um projeto sem CRM passa a exigir:

crm/$id
crm/novo
crm/$id/editar
crm/auditoria

Se exigir, registrar isso como evidência de que existe uma regra global indevida.

---

14. SEGUNDO TESTE

Criar uma especificação separada contendo CRM.

Verificar se somente nesse caso aparecem:

crm/$id
crm/novo
crm/$id/editar
crm/auditoria

Comparar os dois resultados.

---

15. MATRIZ DE DEPENDÊNCIAS

Gerar uma matriz:

Elemento| Origem| Consumidor| É global?| É específico do projeto?
Project Specification| ?| ?| ?| ?
Route Discovery| ?| ?| ?| ?
Frontend Manifest| ?| ?| ?| ?
Quality Gate| ?| ?| ?| ?
Delivery Gate| ?| ?| ?| ?
Required Pages| ?| ?| ?| ?
Route Manifest| ?| ?| ?| ?

Preencher com evidências encontradas no código.

---

16. NÃO CORRIGIR

Durante esta auditoria:

NÃO modificar o comportamento do sistema.

Não:

- remover regras;
- adicionar exceções;
- alterar manifests;
- criar bypass;
- desativar gates;
- apagar testes;
- modificar rotas;
- alterar schemas;
- alterar permissões.

Somente investigar.

---

17. RELATÓRIO FINAL

Ao terminar, apresentar um relatório contendo:

FLUXO REAL

Mostrar o fluxo real encontrado no código.

ORIGEM DAS ROTAS

Explicar exatamente de onde vêm as seis rotas obrigatórias.

CAUSA DO BLOQUEIO

Explicar por que:

frontend_manifest_pages_missing

está acontecendo.

NEXORA VS PROJETO

Informar se existe ou não isolamento entre as regras da plataforma Nexora e as regras do projeto gerado.

MANIFEST

Explicar como o manifesto é criado e atualizado.

QUALITY GATE

Explicar exatamente quais regras ele utiliza.

DELIVERY GATE

Explicar exatamente como ele decide bloquear a entrega.

CACHE

Listar caches envolvidos e possíveis problemas de invalidação.

SHADOW IMPORTS

Informar se existem.

LOOP

Informar se existe possibilidade de loop de reparo.

FLOWAUDITTEST

Mostrar o resultado do teste controlado.

CAUSA RAIZ

Classificar a causa como:

GLOBAL RULE
PROJECT SPECIFICATION
MANIFEST
ROUTE DISCOVERY
QUALITY GATE
DELIVERY GATE
CACHE
SHADOW IMPORT
OTHER

RECOMENDAÇÃO

No final, apresentar a correção arquitetural recomendada, mas NÃO implementá-la ainda.

A auditoria só estará concluída quando for possível responder claramente:

"Quem está dizendo que essas seis rotas são obrigatórias, por que está dizendo isso e em qual ponto do pipeline essa regra é aplicada?"</div>