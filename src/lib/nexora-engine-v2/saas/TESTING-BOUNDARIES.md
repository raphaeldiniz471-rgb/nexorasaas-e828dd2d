# Limites de homologação — SaaS modular

Este documento separa evidência unitária de evidência de integração. Um teste com mocks pode validar contratos e tratamento de respostas, mas **não prova gravação no banco, isolamento real por RLS ou comportamento em navegador**.

## 1. Testes unitários — Vitest, sem banco ou navegador real

Podem rodar em CI sem credenciais ou serviços externos:

- Validação do contrato semântico, requisitos, permissões e caminhos de módulos.
- Compilação determinística do pacote modular e comparação byte a byte com fontes recompilados.
- Rejeição de fontes armazenados adulterados, manifesto incompatível, caminhos inválidos e contrato que não compila.
- Separação de HTML/CSS/JS, criação do ZIP e extração do arquivo ZIP produzido para conferir todos os caminhos e bytes.
- Testes isolados de handlers/API com dependências substituídas podem verificar formato da requisição, validação, códigos HTTP e tratamento de erros. Devem ser rotulados como testes de contrato do handler, não como persistência real.

O teste de exportação em `exporter.test.ts` pertence a esta camada: usa o compilador real de contrato, o exportador real e `unzipSync` para ler o ZIP efetivamente produzido.

## 2. Integração com banco real — necessária para provar persistência

Exige ambiente de teste isolado com banco real e migrations aplicadas:

- Criar um registro pela API real e confirmar a gravação no banco.
- Ler o registro em uma nova requisição/conexão, não a partir do estado em memória do primeiro processo.
- Reiniciar/reabrir a sessão e confirmar que o registro continua disponível.
- Validar isolamento entre contas e projetos com credenciais distintas.
- Validar permissões, RLS e rejeição de operações não autorizadas.

Mocks de Supabase, arrays em memória, `memoryClient`, fixtures ou respostas simuladas **não** podem ser apresentados como prova desses itens.

## 3. E2E em navegador real — necessário para provar o fluxo publicado

Exige navegador automatizado contra uma aplicação publicada/de teste:

- Login, armazenamento e revalidação da sessão após recarregar a página.
- Interação real com a interface de registros, incluindo carregamento manual e confirmação de estados de erro.
- Comportamento do timeout de 25 s do host publicado, liberação de `busy` e bloqueio de escrita incerta.
- Download do ZIP pelo navegador e verificação do arquivo baixado e extraído.
- Reabertura do projeto pela interface, verificando que a versão ativa e os módulos carregados correspondem ao projeto salvo.

Inspecionar HTML gerado ou executar SSR não substitui estes testes de navegador.

## 4. Como reportar resultados

Relatórios devem indicar explicitamente a camada executada:

- **Unitário/contrato:** código e lógica isolada, sem alegação de banco ou navegador.
- **Integração DB:** banco real, migrations, identidade usada e verificações de isolamento.
- **E2E navegador:** navegador/ambiente, fluxo executado e artefatos observados.

Se uma camada não foi executada, deve aparecer como pendente — nunca inferida a partir de uma camada inferior.


## 5. Matriz E2E — WEB-01 a WEB-09 (navegador real)

Executar em navegador real (Playwright/Chromium ou navegador manual) contra projeto de teste publicado ou ambiente isolado. Para cada caso, registrar ID, data/hora com fuso, URL/ambiente, navegador e versão, projeto/versão, conta de teste (sem credenciais), passos, resultado e evidência: captura, vídeo, trace ou log de rede sanitizado. Ocultar cookies, tokens, cabeçalhos Authorization, senhas e dados pessoais.

| ID | Fluxo | Critério objetivo de aprovação | Evidência mínima |
|---|---|---|---|
| WEB-01 | Login de duas contas (sessões independentes) | A e B entram com credenciais distintas; cada sessão permanece vinculada à conta correta, sem assumir a identidade da outra. | Capturas/vídeo dos dois logins e identidade de cada sessão; trace sem credenciais. |
| WEB-02 | Criação de registro pela interface | A cria registro pela interface; recebe confirmação e o registro aparece na listagem da própria conta. | Formulário, confirmação, linha criada e requisição/resposta sanitizada. |
| WEB-03 | Recarga da página | Após recarregar, a sessão válida é restaurada e o registro continua acessível à mesma conta. | Capturas antes/depois e evidência de nova consulta após a recarga. |
| WEB-04 | Reabertura do projeto | Fechar e reabrir recupera a versão esperada, módulos e dados persistidos, sem depender da memória da aba anterior. | IDs de projeto/versão, captura da reabertura e registro recuperado. |
| WEB-05 | Falha de módulo (fallback isolado) | Falha controlada em módulo de teste mostra fallback apenas nele; módulos vizinhos continuam utilizáveis e sem perda de estado. | Vídeo/capturas do fallback e dos módulos vizinhos; log sanitizado. |
| WEB-06 | Recuperação/retry do módulo sem afetar vizinhos | Após corrigir/remover a falha, retry carrega o módulo; vizinhos continuam funcionais e não são reinicializados indevidamente. | Vídeo do retry e evidência de funcionamento contínuo dos vizinhos. |
| WEB-07 | Timeout de 25 s no host publicado (libera busy) | Requisição de teste retida por mais de 25 s atinge timeout; busy é liberado e a interface volta a aceitar navegação/ações permitidas. | Trace com duração, log/captura do timeout e estado de busy após término. |
| WEB-08 | Escrita incerta (bloqueio até conferência) | Resposta perdida após envio marca estado incerto e bloqueia novas escritas até conferência explícita; após conferir, retoma sem duplicar/perder registro. | Trace da escrita, captura do bloqueio, ação de conferência e leitura final. |
| WEB-09 | Download e extração real do ZIP pelo navegador | Navegador baixa ZIP; extração real contém index.html, styles.css, app.js e toda a árvore software/ íntegra. | ZIP baixado, listagem da extração, hashes/comparação byte a byte e captura do download. |

### Classificação e registro das evidências WEB

- **APROVADO:** critério objetivo observado e evidência mínima anexada.
- **REPROVADO:** fluxo executado e pelo menos um critério contradito; registrar passo, resultado e evidência reproduzível.
- **BLOQUEADO/PENDENTE:** ambiente, fixture controlada, credencial descartável ou evidência indisponível. Ausência de execução nunca é aprovação.
- Falhas controladas em WEB-05/06 e interceptações em WEB-07/08 somente em projeto descartável; nunca introduzir defeitos ou atrasos em projeto com usuários reais.
- WEB-03/04 exigem nova leitura após recarga/reabertura. Inspeção de HTML, SSR ou mocks não substitui navegador real.
- Sanitizar traces/logs antes de compartilhar; nunca anexar tokens, cookies, senhas, cabeçalhos Authorization ou dados pessoais.

## 6. Fechamento da Frente 3.3 — reabertura e cadeia soberana

A autoridade persistida do manifesto modular no documento compilado é #nx-data → data.software, produzido por softwareManifest(plan). Esse campo contém o manifesto (version, execution, modules, screens e limitações); as fontes executáveis são recompiladas a partir do contrato semântico validado, não presumidas como conteúdo de data.software.

A cobertura unitária de reabertura em universal/software-runtime.test.ts verifica:
- leitura do manifesto canônico data.software em um HTML real gerado por compileSemanticApp;
- correspondência entre o manifesto salvo e o pacote recompilado;
- montagem dos módulos declarados em um novo documento publicado;
- recuperação e validação da sessão pelo host após recarga (localStorage + ação me);
- ausência de armazenamento de sessão no iframe e confirmação de que a mensagem host → iframe transporta somente nonce e papel, não o token.

### Cadeia técnica de entrega

| Etapa | Contrato / evidência |
|---|---|
| 3.3.1 | UniversalIR como contrato declarativo da aplicação. |
| 3.3.2 | compileSoftwarePackage gera fontes e manifesto determinísticos a partir do contrato validado. |
| 3.3.3 | software-runtime + frameClient executam módulos no iframe isolado; host mantém a sessão e aplica timeout de 25 s nas operações de registros. |
| 3.3.4 | Exportação ZIP real, extração com fflate.unzipSync e comparação byte a byte das fontes modulares. |

**Status de fechamento:** a cobertura automatizada de contrato/reabertura está adicionada nesta entrega. A homologação final da suíte completa deve ser registrada a partir da execução no sandbox Lovable sobre o commit desta entrega. Testes de banco real e E2E em navegador continuam sendo camadas separadas e não são inferidos pelos testes unitários.

Após a suíte completa aprovar e os critérios das camadas externas serem tratados conforme o ambiente de homologação, a Frente 3.3 pode ser formalmente encerrada e a Fase 4 (Créditos/Economia) iniciada. Nenhuma alteração de runEngineV2, migrations, RLS ou dados de produção faz parte deste fechamento.
