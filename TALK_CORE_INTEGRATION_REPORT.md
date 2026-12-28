# Talk Core — integração verificada (18/10/2026 UTC)

## A. Concluído
- Planejamento real do Assistente usa o orquestrador existente, uma vez por pedido, sem repetir ações ou cobrança.
- Telemetria versionada persiste em `assistant_messages.metadata.orchestration`; não inclui texto, anexos, tokens ou saídas privadas.
- Owner Core ganhou a seção Supervisão Talk Core, com consultas reais autenticadas e atualização a cada 15 segundos.

## B. Integrações parciais
- Projetos/sites, código/aplicações, automações, saúde, incidentes e APIs: supervisão por leitura dos registros existentes, não intervenção automática nos motores.
- Assistente: planejamento supervisionado; ações continuam no executor atual com suas permissões e auditoria. Validação de contrato não comprova correção factual da resposta.
- Talk usa o mesmo endpoint do Assistente; voz, layout, reconhecimento e Microsoft não foram alterados.

## C. Preservado
- Criador de Criativos não alterado, conforme ordem anterior.
- Avatar não colocado em nenhuma tela; nenhuma reconstrução de módulos funcionais.

## D. Segurança
- Novo endpoint valida role owner através do cliente autenticado antes de importar cliente privilegiado.
- Conversa fornecida precisa pertencer ao usuário antes de inserir mensagens ou carregar histórico.
- Cache não contorna aprovação humana; ações existentes não ganharam retentativas nem autonomia adicional.
- HTTP 403 é erro de acesso, não evidência de falta de créditos; apenas 402 ativa a pausa por créditos.

## E. Testes
- `bunx vitest run src/lib/talk-core/`: 30/30 passaram.
- Compilação automática: build OK em 02:42:47 UTC.
- Playwright autenticado: painel abriu, sete fontes disponíveis, zero erros JavaScript.
- Pergunta real `Quanto é 17 multiplicado por 23?`: resposta 391 visível; telemetria persistida e lida novamente no painel.

## F. Desempenho
- Primeira execução de planejamento registrada: 829 ms; não é tempo completo de voz.
- Repetição medida do envio no navegador à resposta textual visível: 2.862 ms.
- Não há medição anterior equivalente: nenhum ganho percentual pode ser afirmado.
- Esses testes usam cálculo determinístico, não geração aberta da IA nem síntese Microsoft.

## G. Alertas
- Falhas são expostas somente como estados seguros das fontes e contadores; erros brutos/credenciais não saem pelo monitor.
- Consulta indisponível aparece como indisponível; ausência de registros não é prova de saúde.
- Histórico exibido é amostra de até 30 registros por fonte nas últimas 24 horas, não população completa.

## H. Não implementado
- Reparação autônoma, aprovação humana persistida por operação, correlação de custos por turno e supervisão de cada etapa interna dos motores.
- Nenhum agente permanente, promessa de milhões de unidades simultâneas ou garantia de latência máxima.

## I. Bloqueios e validações externas
- Qualidade e velocidade de respostas abertas do modelo não foram retestadas; o bloqueio 402 relatado anteriormente não foi revalidado neste turno.
- Microfone, interrupção por voz e áudio no aparelho físico continuam sem validação física nesta entrega.

## J. Veredito
Integração inicial real e testada, com observabilidade compartilhada e correções de segurança; Prompt 5 permanece parcial, não integralmente concluído. Evoluções autônomas exigem contratos específicos de aprovação/idempotência antes de permitir mutações globais.