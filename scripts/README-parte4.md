# Parte 4 — execução dos testes DB e WEB

Este roteiro é para **ambiente de teste isolado**, com projetos exclusivos e contas descartáveis. Não use projetos com usuários reais. Os scripts não fazem limpeza automática: registros criados permanecem no banco para inspeção e remoção manual autorizada.

## 0. Pré-requisitos

- Sincronize o projeto com o commit que contém os dois scripts.
- Use a mesma URL publicada do ambiente de teste em BASE_URL.
- Tenha dois projetos SaaS de teste distintos, com schema/tabelas aplicados e módulos publicados.
- Crie/prepare duas contas descartáveis A e B no projeto A. Para o fluxo DB, o script Node tenta signup e depois login; para WEB, as contas precisam existir antes da execução.
- Não reutilize credenciais pessoais. Não coloque valores reais em arquivos .env versionados, argumentos de terminal compartilhados, prints ou logs.

## 1. Teste DB-01 a DB-08 — verify-db-isolation.mjs

### Pré-requisitos

Node.js 20 ou superior (ou Bun compatível com fetch, crypto.randomUUID e process.env).

### Variáveis obrigatórias

| Variável | Conteúdo |
|---|---|
| BASE_URL | Origem HTTP(S) da aplicação publicada de teste. |
| PROJECT_A_ID | UUID do projeto de teste A. |
| PROJECT_B_ID | UUID diferente do projeto B, usado no teste de token cruzado. |
| ENTITY_SLUG | Slug da tabela aplicada no projeto A; letras minúsculas, números e _. |
| RECORD_PAYLOAD_JSON | Objeto JSON com campos válidos; não incluir id, user_id ou created_at. |
| EMAIL_A | E-mail descartável da conta A. |
| EMAIL_B | E-mail descartável diferente, para a conta B. |
| TEST_PASSWORD | Senha descartável válida para ambas as contas. |

### Variáveis opcionais

| Variável | Conteúdo |
|---|---|
| OWNER_TOKEN | Sessão/token de owner obtido no ambiente de teste; usado somente no teste opcional de inspect. Nunca imprimir ou compartilhar. |
| UNAUTHORIZED_ENTITY | Slug que não existe em created_tables; se omitido, o script gera um slug aleatório. |

### Comando

No diretório raiz, configure as variáveis no ambiente do terminal (sem colocá-las no Git) e execute:

~~~bash
export BASE_URL='https://SEU-AMBIENTE-DE-TESTE'
export PROJECT_A_ID='UUID-DO-PROJETO-A'
export PROJECT_B_ID='UUID-DO-PROJETO-B'
export ENTITY_SLUG='registros'
export RECORD_PAYLOAD_JSON='{"nome":"Registro de teste","status":"novo"}'
export EMAIL_A='conta-a-descartavel@example.test'
export EMAIL_B='conta-b-descartavel@example.test'
export TEST_PASSWORD='SENHA-DESCARTAVEL'
node --check scripts/verify-db-isolation.mjs
node scripts/verify-db-isolation.mjs
~~~

O script executa chamadas reais às rotas públicas de autenticação/registros. Portanto, **somente** rode-o quando estiver autorizado a gravar registros descartáveis no banco de teste. Ele não executa migrations, não altera RLS/configuração e não apaga dados. Registre o resultado sanitizado e preserve os UUIDs para conferência manual.

## 2. Teste WEB-01 a WEB-09 — verify-web-e2e.py

### Instalar Playwright + Chromium

Python 3.10 ou superior:

~~~bash
python -m pip install playwright
python -m playwright install chromium
~~~

### Variáveis obrigatórias

| Variável | Conteúdo |
|---|---|
| BASE_URL | Origem do ambiente publicado de teste. |
| PROJECT_A_ID | UUID do projeto que será exercitado pela interface. |
| PROJECT_B_ID | UUID distinto do segundo projeto de teste. |
| PROJECT_URL_TEMPLATE | URL relativa ou absoluta do app publicado, contendo {project_id} no local do ID. |
| EMAIL_A | Conta descartável A já criada no projeto A. |
| EMAIL_B | Conta descartável B já criada no mesmo projeto A, para testar sessões independentes. |
| TEST_PASSWORD | Senha descartável usada pelas contas A e B. |
| E2E_RECORD_FIELDS_JSON | JSON de rótulo visível → valor textual do formulário; inclua {unique} em pelo menos um valor. |
| E2E_EXPORT_URL | URL da tela autorizada de exportação/ZIP; pode conter {project_id}. |

### Variáveis opcionais de navegação e seletores

| Variável | Padrão / finalidade |
|---|---|
| PROJECT_A_URL | Sobrescreve a URL calculada para o projeto A. |
| PROJECT_B_URL | Sobrescreve a URL calculada para o projeto B (reservada para extensões da matriz). |
| E2E_MODULE_LABEL | Nome/parte do nome do módulo; omitido = primeiro módulo disponível. |
| E2E_NEW_BUTTON_REGEX | Regex do botão de novo registro; padrão Novo\|Adicionar\|Cadastrar\|Criar. |
| E2E_SAVE_BUTTON_REGEX | Regex do botão de salvar; padrão Salvar\|Cadastrar\|Adicionar\|Confirmar. |
| E2E_EXPORT_BUTTON_REGEX | Regex do botão de download; padrão Baixar ZIP\|Exportar ZIP\|Baixar projeto\|Exportar. |
| E2E_FAIL_MODULE_VIEW | Caminho da view do módulo no pacote, para falha controlada direcionada; omitido = primeira view carregada. |
| E2E_SCREENSHOT_DIR | Pasta de capturas e artefatos; padrão /tmp/browser. |
| E2E_HEADLESS | 1 (padrão) ou 0 para navegador visível. |
| E2E_BUILDER_EMAIL | Opcional: conta descartável da plataforma Nexora, caso a tela de exportação exija login do construtor. |
| E2E_BUILDER_PASSWORD | Senha dessa conta, somente por variável de ambiente. |

E2E_RECORD_FIELDS_JSON deve usar os rótulos acessíveis exibidos na interface. Exemplo de formato (substitua os rótulos pelos que realmente aparecem no módulo):

~~~json
{"Nome":"Registro E2E {unique}","Observação":"Teste descartável"}
~~~

### Comando

Configure as variáveis no terminal. Não salve senhas/tokens no repositório. O exemplo abaixo usa valores ilustrativos:

~~~bash
export BASE_URL='https://SEU-AMBIENTE-DE-TESTE'
export PROJECT_A_ID='UUID-DO-PROJETO-A'
export PROJECT_B_ID='UUID-DO-PROJETO-B'
export PROJECT_URL_TEMPLATE='/SEU-CAMINHO-PUBLICADO/{project_id}'
export EMAIL_A='conta-a-descartavel@example.test'
export EMAIL_B='conta-b-descartavel@example.test'
export TEST_PASSWORD='SENHA-DESCARTAVEL'
export E2E_RECORD_FIELDS_JSON='{"Nome":"Registro E2E {unique}","Observação":"Teste descartável"}'
export E2E_EXPORT_URL='/SEU-CAMINHO-DA-EXPORTACAO/{project_id}'
export E2E_SCREENSHOT_DIR='/tmp/browser'
python scripts/verify-web-e2e.py
~~~

### Cobertura

- WEB-01: autentica A e B em contextos de navegador separados, no mesmo app/projeto A.
- WEB-02: cria um registro descartável pela interface do módulo.
- WEB-03: recarrega a página e confirma sessão e registro.
- WEB-04: abre o app em nova aba e confirma a recuperação do estado salvo.
- WEB-05: injeta falha controlada de carregamento em um único módulo e verifica o fallback.
- WEB-06: aciona o retry do módulo e verifica a navegação dos módulos.
- WEB-07: atrasa uma leitura real por mais de 25 segundos, verifica a recuperação da interface e tenta uma nova gravação descartável para confirmar a liberação do estado busy.
- WEB-08: encaminha uma escrita descartável ao servidor, descarta a resposta antes de chegar ao navegador e verifica o aviso de resultado incerto/bloqueio de nova escrita.
- WEB-09: baixa o ZIP pela interface de exportação, extrai o arquivo e verifica index.html, styles.css, app.js e software/.

O script pode precisar de E2E_MODULE_LABEL, rótulos de campos e URLs adaptados à interface real do projeto. Se um seletor/fluxo não corresponder, o caso deve permanecer reprovado/bloqueado; não trate ausência de evidência como aprovação.

### Segurança e interpretação

- Capturas ficam somente em E2E_SCREENSHOT_DIR (padrão /tmp/browser). O ZIP baixado e a pasta extraída do WEB-09 também ficam nessa pasta.
- Senhas são preenchidas diretamente pelo Playwright e nunca impressas. O script não imprime tokens, cookies, cabeçalhos Authorization ou conteúdo de formulários.
- Não habilite trace/HAR em compartilhamento sem sanitização: eles podem conter dados sensíveis.
- Registros criados em WEB-02 e WEB-08 são descartáveis, mas **não** são apagados automaticamente.
- WEB-05/06 usam falha local controlada no navegador. WEB-07/08 usam interceptação de rede local do Playwright; execute apenas em projeto de teste exclusivo.
- WEB-08 pode ter persistido o registro no servidor mesmo que o navegador não tenha recebido a resposta. Confira manualmente antes de repetir o teste.
- O resultado do script é evidência E2E somente para os fluxos executados. Não substitui DB-01..DB-08, inspeção de RLS ou auditoria de segurança.

Atualizado para disparo de sincronização.
