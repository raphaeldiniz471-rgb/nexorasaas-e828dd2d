# Etapa 3 — resultado verificado

## Entregue
- Recebimento POST JSON com assinatura HMAC SHA-256 sobre timestamp, ID e bytes originais; janela de cinco minutos e máximo de 64 KB.
- Segredo e corpo criptografados por conta; navegador recebe somente configuração permitida, estado e horários.
- Configuração salva pausada; ativação explícita exige Plus, fluxo manual válido e configuração aprovada inalterada.
- Deduplicação durável por endpoint/ID, conflito se o corpo mudar e aquisição serial. Um evento iniciado ou incerto não é reexecutado.
- Mapeamento limitado a escalares de campos existentes do corpo HTTP; nenhum evento altera URL, cabeçalhos ou credenciais.
- Reutiliza executor; três etapas por fluxo, chamadas limitadas a cinco segundos, sem retry. Falhas fecham a entrada; efeitos já iniciados podem exigir reconciliação.

## Provas
- Teste autenticado, não demo: configurar, ativar, receber evento e consultar o resultado na tela; o evento gerou um lembrete persistido.
- Trinta envios simultâneos do mesmo ID: uma linha de evento, uma execução e uma tarefa; corpo cifrado removido ao finalizar.
- HTTP 401 para assinatura ausente/expirada, 409 para ID com corpo diferente e entrada pausada.
- Banco real em fixture isolada: trinta eventos distintos aceitos e o 31º limitado; trinta claims simultâneos iniciaram apenas um; um running não foi readquirido; configuração alterada não pôde ser reativada.
- Celular 390 × 844: janela dentro da tela, sem extravasamento horizontal; X fecha. Desktop também exercitado.
- Testes regressivos de permissões leem os privilégios efetivos do banco mediante NEXORA_LIVE_DB_TESTS=1, sem modificar dados nem ler chaves.

## Falha encontrada e correção
O GRANT por coluna não retirava permissões amplas já existentes, portanto authenticated ainda podia selecionar ciphertext. A migração aditiva 0079 revoga privilégios de tabela e coluna de PUBLIC/anon/authenticated e concede de volta apenas as colunas públicas para o dono. Teste real confirma: leitura de metadados permitida; segredo e payload proibidos; UPDATE, aceitação e claim diretos proibidos.

## Limites — não é “100% perfeito”
- É um contrato Nexora HMAC, não adaptadores nativos de Stripe/WhatsApp/Kiwify. Provedores com assinaturas próprias ainda precisam de um adaptador verificado.
- O teste foi no servidor local com dados reais. Persistência pós-resposta via waitUntil e o fluxo completo na versão publicada ainda precisam ser observados após publicar.
- A fila é durável, mas o processamento é limitado a três eventos por chamada e oito segundos antes de começar outro evento. Saldo pendente depende de novo recebimento ou da ação explícita “Processar pendentes”; não há consumidor continuamente agendado. Um running interrompido fica incerto para revisão, não retorna automaticamente à fila.
- A expiração de pendentes em 24 horas ocorre ao tentar adquirir eventos. Não é uma promessa de purga automática de endpoints sem atividade.
- Nenhuma garantia exatamente-uma-vez sobre efeitos externos ou suporte a qualquer automação. A resposta 202 confirma aceitação, não a conclusão da ação.
- Etapa 4 de autocura/diagnóstico avançado não foi implementada neste pedido.
- A lacuna anterior de chamada HTTP externa real com DNS permanece separada; receber evento local não comprova envio a uma API externa.