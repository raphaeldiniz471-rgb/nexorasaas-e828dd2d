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
