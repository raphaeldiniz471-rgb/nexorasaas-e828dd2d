# Conexão bancária sem identificador técnico

## Situação atual (verificada)

- O provedor de Open Finance configurado é a Pluggy, e as credenciais do provedor já estão presentes no servidor.
- A tela atual pede que a pessoa cole um "Identificador da conexão autorizada" e clique em "Concluir conexão": o botão "Autorizar" só cria o consentimento e não abre nada.
- Já existem a tabela de conexões (instituição, situação, consentimento, última sincronização, erro), a sincronização idempotente por identificador externo da movimentação, o registro de eventos de sincronização, o webhook do provedor e os e-mails financeiros. Nada disso será duplicado.
- O segredo de assinatura do webhook do provedor ainda não está salvo, então hoje o webhook responde "não configurado".

## O que muda para a pessoa

Card único:

```text
🏦 Conectar conta bancária
Conecte sua conta com segurança para a Nexora organizar
seus saldos, contas e movimentações autorizadas.
[ + Conectar conta ]     🔒 Conexão segura
```

Ao tocar, abre o fluxo oficial do provedor (seleção do banco e autorização dentro do ambiente da instituição). Ao voltar, a Nexora registra a conexão, sincroniza e mostra "Conta conectada com sucesso" com a instituição. Nenhum campo de identificador, token, senha ou PIN — todos removidos.

Depois de conectada, o card vira: instituição, situação, saldo consolidado, quantidade de movimentações, última sincronização e os botões Sincronizar agora, Reconectar e Desconectar (com confirmação explícita, sem apagar histórico).

Estados visíveis e sempre com saída: Conectar, Preparando conexão segura, Redirecionando, Aguardando autorização, Sincronizando, Conectada, Reconexão necessária, Conexão cancelada, e erro em linguagem clara ("A autorização foi cancelada", "A conexão expirou. Reconecte sua conta", "Não conseguimos sincronizar agora. Tentaremos novamente"). Cada estado tem tempo limite, nada fica girando para sempre.

Tudo dimensionado para celular: botão grande, sem rolagem lateral, sem campo cortado, painel de autorização dentro da tela.

## Como será feito (técnico)

1. **Sessão de autorização** — nova tabela `financial_connect_sessions` (usuário, provedor, `state` aleatório, situação, `provider_item_id` quando conhecido, expiração) com GRANT + RLS por `auth.uid()`. Serve de proteção de estado e de chave de idempotência do fluxo.
2. **Início** — server fn `financeStartConnection` (autenticada): cria a sessão, gera o token de consentimento pelo adaptador existente e devolve apenas a URL oficial do Pluggy Connect (`connect_token` + `state`), nunca credenciais. Reaproveita `createConsentToken`.
3. **Autorização** — o fluxo do provedor abre em painel de tela cheia (mobile-first) e o retorno é capturado por dois caminhos redundantes: mensagem de sucesso do próprio fluxo e a rota de callback `/financeiro/bank/callback`, que só lê os parâmetros necessários, valida o `state` contra a sessão e repassa ao backend, sem processar segredo no navegador.
4. **Conclusão no servidor** — `financeCompleteConnection` valida sessão/`state`, descobre o identificador da conexão pelo próprio provedor (itens do usuário pelo `clientUserId`) quando o fluxo não o devolve, grava/atualiza a conexão (sem duplicar: único por usuário + provedor + identificador externo) e dispara a sincronização. `financeRegisterConnection` deixa de aceitar identificador vindo do cliente.
5. **Webhook** — caminho adicional de conclusão: eventos de item criado/atualizado do provedor reconciliam a sessão pendente e sincronizam, mantendo a idempotência por `event_id` já existente. Requer o segredo de assinatura salvo (abaixo).
6. **Sincronização e reconexão** — `financeSync` ganha mensagens contextuais e marca `reconnect_required` quando o provedor indica autorização expirada; "Reconectar" reabre o fluxo do provedor apontando para a conexão existente. Campos de trilha (início, fim, situação, erro) gravados na conexão e em eventos de sincronização.
7. **Observabilidade** — eventos `connection_started`, `authorization_created`, `authorization_redirected`, `callback_received`, `connection_created`, `sync_started/completed/failed`, `reconnection_required`, `connection_disconnected` registrados com usuário e conexão, sem nenhum dado sensível.
8. **Consultor e chat financeiro** — após cada sincronização, recategorização, orçamentos, recorrências, alertas e agregados são recalculados pelos módulos já existentes, então o chat responde sobre o mês real sem inventar valores.
9. **Legado** — `src/lib/pluggy.functions.ts` e a tabela antiga `bank_connections` deixam de ser usados pela Central Financeira; nada é apagado.

## Validação

Tipagem, build e verificação de tela em desktop e celular; teste de callback repetido e de recarregar a página durante a autorização, confirmando conexão, contas e movimentações sem duplicidade; nenhum dado fictício em nenhum estado.

## Única configuração externa

Para o retorno automático pelo webhook do provedor, é preciso salvar o segredo de assinatura do webhook e cadastrar o endereço do webhook no painel do provedor. Sem isso, a conexão ainda conclui pelo retorno do próprio fluxo de autorização; apenas a reconciliação automática em segundo plano fica inativa.
