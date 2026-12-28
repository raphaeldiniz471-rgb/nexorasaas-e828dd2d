# Conclusão das correções de fluidez

Data da validação: 24/11/2026 (UTC).

## Entregue

- Fechamento do menu acima do cabeçalho, com área de toque de 44 × 44 pixels.
- Galeria por páginas reais de 25 projetos, com cursor composto por data e identificador; mantém cinco colunas e cinco linhas, deslocamento lateral e esteira.
- Lista inicial sem chamadas ao armazenamento de imagens; publicações e domínios são consultados apenas para os projetos daquela página.
- Prévias privadas de rascunhos consultadas/capturadas em fila, somente quando visíveis; leituras têm prazo e são canceladas ao ocultar/sair do cartão. Falhas temporárias no armazenamento não iniciam recapturas indiscriminadas.
- Apenas os painéis vizinhos mantêm cartões montados; os demais conservam o espaço necessário ao deslocamento.
- Removida a consulta antiga, invisível e sem paginação do Criador; criação/edição/exclusão agora invalidam a galeria efetiva.
- Créditos e estudos compartilham suas assinaturas e agrupam notificações, com descarte após o último consumidor sair.
- Leituras de Aulas usam as colunas reais `last_seen_at`/`started_at`, preservam o campo de resposta anterior por alias e limitam concorrência a seis tarefas.
- Busca de domínios com concorrência limitada e espera DNS limitada; reconciliação em pequenos lotes preserva a confirmação real do registrador e SSL, sem adicionar retries de efeitos colaterais.
- Chat educacional/Assistente compartilhado com mensagem recuperável, token atual no envio, opção de interromper, limite de espera e limpeza de arquivos temporários.

## Evidência automatizada

49 testes passaram em 12 arquivos, incluindo:

- Conta com 1.132 projetos: handler isolado retorna 25 itens, busca no máximo 26 e realiza três consultas delimitadas sem acessar armazenamento privilegiado.
- Cursor de próxima página e desempate por identificador.
- Consultas limitadas ao dono e aos projetos da página.
- Falha na primeira consulta não dispara consultas secundárias.
- Prévia fora da tela não inicia leitura; arquivo existente evita nova captura; saída da tela cancela a leitura.
- Uma assinatura por grupo de consumidores e limpeza mesmo quando a autenticação resolve após desmontagem.
- Oito consultas de resumo educacional nunca iniciam mais de seis simultaneamente.
- Regressões das regras de galeria, privacidade das prévias, aulas e preços/registro de domínios.

Última compilação observada antes do relatório: `build OK`.

## Evidência na interface autenticada

- Na conta autorizada usada no início da validação, a galeria reconheceu 1.132 projetos e exibiu os primeiros 25 em aproximadamente 2,44 segundos, incluindo rascunhos. Três imagens estavam disponíveis após 25 segundos; isso não comprova captura concluída para todos os cartões.
- Navegação para páginas adicionais e abertura de um projeto no Criador foram exercitadas; sem erro de execução JavaScript no teste.
- Na sessão autorizada final, a conta não tinha projetos. A galeria mostrou o estado vazio corretamente, sem carregamento infinito.
- Menu móvel aberto/fechado pelo X três vezes consecutivas, sem erro JavaScript.
- Falha temporária de consulta simulada no navegador exibiu erro recuperável; depois de remover a falha, “Tentar novamente” carregou o estado real da conta.

## Trinta leituras concorrentes

Teste real com 30 páginas de navegador usando **a mesma conta autorizada**, contra a prévia local e sua configuração de leitura:

| Medida | Resultado |
| --- | --- |
| Consultas da galeria | 30 |
| Respostas HTTP 200 | 30/30 |
| Mediana da consulta | 676,45 ms |
| Percentil 95 | 1.167,7 ms |
| Erros JavaScript | 0 |
| Tempo total incluindo abrir 30 interfaces | 16,95 s |

A conta estava vazia: este teste não exercitou carga concorrente de imagens. A medição anterior de 30 aberturas frias também concluiu 30/30, mas levou 18,795 segundos no navegador; isso não é a latência individual da consulta.

## Limitações e veredito

- **Não é um teste de 30 identidades diferentes**, nem certificação de capacidade do site publicado. Não foram criadas contas em massa, contornados limites por IP ou usadas credenciais de outras pessoas.
- Não foram disparadas gerações de IA, pagamentos, compras/registros reais de domínios ou envio de mensagens para simular carga.
- A recuperação do chat foi revisada no código; geração real e microfone não foram certificados nesta etapa.
- Dependências externas, conexão móvel, arquivos de projeto e captura inicial ainda podem falhar; a interface agora limita espera e permite recuperação nos caminhos corrigidos.
- Não foi repetida uma auditoria exaustiva de toda a Nexora, nem certificada a infraestrutura publicada.

**Veredito:** correções delimitadas implementadas, compilação válida e testes descritos aprovados; não há fundamento para afirmar “100% perfeito”. Publicar é necessário para levar as mudanças ao endereço público; depois disso, capacidade com contas independentes e imagens precisa ser medida separadamente.