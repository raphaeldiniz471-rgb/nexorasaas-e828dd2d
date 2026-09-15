# NEXORA EMAIL ENGINE — envio central de e-mails com Resend

Motor único de e-mails transacionais: um evento é registrado no banco, um agendador processa, o template é montado no servidor e o envio sai pelo Resend, com histórico, retentativas e bloqueio de duplicidade.

## Aviso de segurança

A chave do Resend foi colada no chat, ou seja, ficou registrada em texto. Vou gravá-la no cofre de segredos do projeto (nunca no código nem no banco), mas recomendo gerar uma nova chave no painel do Resend depois e me avisar para substituir.

## O que será construído

### 1. Registro de eventos (banco)
- Tabela `email_events` com: usuário, tipo do evento, e-mail, template, dados do evento (JSON), status (`pending`/`processing`/`sent`/`failed`/`cancelled`), provedor, id da mensagem no Resend, agendamento, enviado em, falhou em, tentativas, erro, datas.
- Duplicidade impossível: índice único por usuário + tipo de evento + referência + data de referência.
- Acesso restrito: cada pessoa só vê os próprios registros; toda escrita acontece no servidor.

### 2. Motor central
- Um único ponto de entrada no servidor (`enqueueEmailEvent`) usado por toda a Nexora — nenhuma tela ou função chama o Resend diretamente.
- Um processador (`processEmailQueue`) que pega os eventos pendentes/vencidos, monta o HTML, envia pelo Resend, grava o id retornado e o status.
- Retentativa com no máximo 3 tentativas e espera crescente; depois disso o evento fica como falha com o motivo registrado.
- Validação do e-mail e escape das variáveis antes de entrar no HTML.

### 3. Templates
- Moldura global escura da Nexora (exatamente o HTML enviado) com `{{email_content}}`, `{{current_year}}` e `{{email_subject}}`.
- Seis conteúdos: boas-vindas, assinatura ativada, lembrete de renovação, renovação confirmada, pagamento não concluído e cancelamento — usando os HTMLs enviados e o mesmo padrão visual para os que não vieram prontos.

### 4. Momentos de disparo (reaproveitando o que já existe)
- Conta criada: substitui o envio de boas-vindas atual pelo motor novo.
- Assinatura ativada, renovação confirmada, pagamento falhado e cancelamento: ligados ao motor de assinaturas já existente, apenas quando o backend confirma o fato (nunca no início do checkout).
- Lembretes de renovação: rotina no servidor que lê as assinaturas ativas e agenda 7, 3 e 1 dia antes da próxima cobrança, com os intervalos configuráveis. Assinatura cancelada cancela os lembretes futuros; mudança de plano ou de data recalcula.

### 5. Verificação
- Teste automatizado de cada um dos seis eventos: evento criado, template certo, variáveis trocadas, HTML válido, links corretos, id do Resend gravado, status atualizado, retentativa e bloqueio de duplicidade.
- Envio real de verificação para a conta do dono em cada evento.

## Detalhes técnicos

- Migração: tabela `public.email_events` + GRANTs + RLS (leitura própria) + índice único de idempotência + trigger de `updated_at`.
- Novos arquivos: `src/lib/email/engine.server.ts` (fila, retry, idempotência), `src/lib/email/resend.server.ts` (cliente HTTP server-only), `src/lib/email/templates/*.ts` (moldura global + 6 conteúdos), `src/lib/email/renewal-scheduler.server.ts`.
- Rota de processamento: `src/routes/api/public/hooks/email-queue.ts` (fila + agendamento de lembretes), protegida por segredo próprio, acionada por cron horário via `pg_cron` (cadência horária mantém o custo baixo e atende o lembrete diário).
- Integrações: `src/lib/welcome-email.functions.ts` passa a chamar o motor; `src/lib/billing/subscription.server.ts` (`processProviderEvent`, `cancelSubscription`, `syncProfileFromSubscription`) publica os eventos de assinatura.
- Segredos: `RESEND_API_KEY` e `EMAIL_QUEUE_SECRET`, apenas em `process.env` no servidor; nunca em resposta de API ou log.
- Preservado sem alteração: autenticação, usuários, projetos, pagamentos, gateways, créditos, RLS existente e os templates de autenticação atuais.
