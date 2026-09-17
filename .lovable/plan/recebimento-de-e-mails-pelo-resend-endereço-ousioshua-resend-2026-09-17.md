# Recebimento de e-mails pelo Resend (endereço @ousioshua.resend.app)

O envio atual não muda. Esta entrega liga o endereço de recebimento do Resend ao backend da Nexora, com registro de eventos, idempotência e visualização no Mail Center.

## Situação atual (verificada)

- Já existe endpoint de recebimento protegido por assinatura em `/api/public/webhooks/resend-inbound`.
- Já existem as tabelas de conversas e mensagens do Mail Center, com acesso só do proprietário.
- O endereço de resposta hoje aponta para `naoresponda@enviar.mynexora.org`, que depende de MX próprio — é isso que vai deixar de ser necessário.

## O que será feito

### 1. Endereço de recebimento
- Passar a usar o endereço do Resend (`nexora@ousioshua.resend.app`) como endereço de resposta de todos os e-mails do Mail Center e dos automáticos, sem tocar no remetente.
- Endereço configurável, com esse valor como padrão. Sem dependência de MX no domínio.

### 2. Registro bruto dos eventos + idempotência
- Nova tabela de eventos de entrada guardando: id do evento, id da mensagem, remetente, destinatários, assunto, data/hora, status do processamento, payload necessário, erro e datas.
- Chave única pelo id do evento: reenvio do mesmo evento não cria registro novo nem duplica mensagem.
- Acesso restrito ao proprietário; toda escrita ocorre no servidor.

### 3. Endpoint rápido e robusto
- Resposta imediata ao Resend: valida a assinatura, grava o evento como pendente e devolve OK.
- O processamento (criar a mensagem e agrupar na conversa) roda depois, no mesmo processador agendado que já existe, com repetição em caso de erro e registro do motivo.
- Aceita também o caminho `/api/public/webhooks/resend` como apelido do endpoint atual, para qualquer configuração já feita no painel do Resend.
- Eventos que não são de recebimento são reconhecidos e ignorados sem erro.

### 4. Área administrativa
- Nova aba "Entrada (eventos)" dentro do Mail Center: lista os eventos recebidos com remetente, assunto, data, status, erro, além de reprocessar um evento com falha.
- A Caixa de entrada existente continua mostrando as mensagens já processadas.

### 5. Verificação ponta a ponta
- Teste do caminho completo: evento assinado → endpoint → banco → processamento → conversa e mensagem visíveis no Mail Center.
- Teste de reenvio do mesmo evento (sem duplicidade) e de evento inválido (recusado).

## Detalhes técnicos

- Migração: `public.email_inbound_events` (event_id único, message_id, from_email, to_emails, subject, received_at, status, payload, error, timestamps) + GRANTs + RLS owner-only + trigger de `updated_at`.
- `src/routes/api/public/webhooks/resend-inbound.ts`: mantém verificação svix com `RESEND_INBOUND_SECRET`; passa a apenas persistir o evento e retornar 200. Novo `src/routes/api/public/webhooks/resend.ts` delega ao mesmo handler.
- `src/lib/mail-center.server.ts`: `INBOUND_REPLY_ADDRESS()` passa a usar `EMAIL_INBOUND_ADDRESS` com padrão `nexora@ousioshua.resend.app`; novas funções `recordInboundEvent` e `processInboundEvents` (lote, retry 3, idempotência por `event_id`) reutilizando `storeInboundMessage`.
- `src/routes/api/public/hooks/mail-center-dispatch.ts`: passa a processar também a fila de eventos de entrada (mesmo cron de 15 min).
- `src/lib/mail-center.functions.ts`: `mailInboundEvents` e `mailReprocessInboundEvent` com `requireVerifiedAuth` + `assertOwnerAccess`.
- `src/components/owner/mail-center.tsx`: aba nova reutilizando os padrões responsivos atuais.
- Segredos permanecem só no servidor. Envio, autenticação, billing, créditos e RLS existentes não são alterados.

## Configuração manual única restante

No painel do Resend, apontar o webhook do evento `email.received` para `https://mynexora.org/api/public/webhooks/resend-inbound` usando o segredo já salvo. Nada mais de DNS é necessário com o endereço `@ousioshua.resend.app`.
