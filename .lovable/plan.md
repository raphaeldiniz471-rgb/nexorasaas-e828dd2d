# Credit Engine Central — Nexora

## Auditoria (feita antes de qualquer alteração)

O que já existe e será REUSADO (não duplicar):

- Carteira: `nexora_credits` (saldo diário, saldo bônus, próxima renovação) + `nexora_ensure_daily`.
- Histórico: `nexora_credit_ledger`.
- Pacotes e compras: `nexora_credit_packages`, `nexora_credit_purchases`.
- Consumo atual: `nexora_consume_credits`, `ai_builder_reserve_credits`, `ai_builder_refund_credits`, `nexora_grant_bonus`.
- Pagamentos: Mercado Pago em produção (`/api/public/webhooks/mp`, `mp.functions.ts`) já concedendo créditos com idempotência.
- Planos: `entitlements.server.ts` + `billing-trial.ts` (fonte única server-side), `nexora_is_unlimited`, papéis em `user_roles`.
- Interface: saldo já aparece na barra lateral e na página de Créditos.
- Consumidores de IA que hoje debitam por conta própria: Construtor de sites, edição por chat, criativos, vídeo, fila de renderização, assistente, agenda, saúde, brains.

Problemas encontrados:

1. Cada funcionalidade decide o custo no próprio arquivo (tabela `COST` local), sem catálogo central.
2. A reserva do construtor debita direto; não existe estado de operação (reservado/consumido/estornado) auditável.
3. Reservas órfãs só são tratadas por um reaper específico de criativos.
4. Não há chave de idempotência por operação — cliques repetidos podem cobrar duas vezes.
5. Plano Free/Pro descrito como "10/dia" e "20/dia" (texto e regra antigos).
6. Benefício de domínio grátis não está amarrado à conta.

## O que será construído

### Banco (uma migração, tabelas novas + ajustes)

- `credit_operation_types` — catálogo central de operações: código, nome, categoria, custo, faixa mín/máx, ativo, versão. Semeado com a tabela de custos pedida.
- `credit_operations` — cada operação econômica: usuário, tipo, projeto, custo, estado (`PENDING → RESERVED → PROCESSING → CONSUMED | RELEASED`), chave de idempotência única, referência de IA, expiração da reserva.
- `credit_grants` — lotes de crédito com origem (gratuito/comprado), ciclo, validade; renovação diária/mensal grava exatamente um lote por ciclo (índice único por ciclo).
- `nexora_credits` ganha coluna de saldo reservado, mantendo os campos atuais.
- `nexora_credit_ledger` ganha tipo de movimentação, saldos antes/depois, operação, motivo e metadados.
- Funções transacionais: reservar (com bloqueio de linha, impede saldo negativo e cobrança dupla), confirmar, liberar/estornar (total ou parcial), conceder ciclo gratuito diário (100), conceder ciclo Pro mensal (1.000), ajuste administrativo, reconciliação e varredura de reservas vencidas.
- Prioridade de consumo: primeiro gratuitos que expiram antes, depois comprados. Renovação diária nunca toca em créditos comprados.
- RLS: cada pessoa lê apenas a própria carteira, operações e histórico; escrita somente pelo backend. Índices por usuário, projeto, tipo, estado, data e chave de idempotência.

### Serviços (novos, em `src/lib/credit-engine/`)

- `policy.ts` — resolve custo pelo catálogo (nunca aceita custo do navegador).
- `engine.server.ts` — `reserve / confirm / release` com correlação e logs.
- `wallet.server.ts` — carteira e renovações.
- `credit-engine.functions.ts` — carteira, estimativa, histórico e reconciliação para a interface.
- Reaper de reservas vencidas em rota pública protegida.

### Integrações (cirúrgicas, sem reescrever funcionalidades)

Passam a chamar o motor: construtor de sites, edição por chat, geração de componente/seção/página, análise e correção de código, geração de imagem, criativos, vídeo, fila de renderização, assistente. Ações sem custo (abrir projeto, navegar, salvar edição manual, ver histórico) continuam gratuitas.

Regras antigas removidas/substituídas: contadores por funcionalidade e os textos "10/dia" e "20/dia" passam a Free 100/dia e Pro 1.000/mês. O antigo Gerador de Criativos não é reativado; suas dependências serão verificadas antes de qualquer remoção.

### Pagamentos

O webhook do Mercado Pago continua sendo a única autoridade para liberar créditos, agora gravando o lote comprado e o histórico com o identificador do pagamento — webhook repetido não concede nada novamente.

### Interface (mantendo a identidade atual)

- Saldo com raio no cabeçalho/barra lateral; ao clicar, painel "Economia de créditos" com disponível, gratuitos, comprados, próxima renovação, comprar e histórico.
- Confirmação antes de ações caras: custo estimado, saldo atual e saldo após.
- Sem créditos: mensagem clara com "Comprar créditos" e "Ver planos", e o tempo até a renovação para quem é Free.
- Desktop, tablet e celular tratados separadamente.

### Painel administrativo

Ampliação do painel de créditos existente: buscar pessoas, ver saldo/plano/consumo, editar custos e pacotes, ativar/desativar operações, adicionar/remover créditos com motivo registrado, consultar histórico e métricas (emitidos, usados, comprados, estornados, expirados, operações mais caras/usadas, taxa de falha).

### Domínio Pro

Um benefício de domínio grátis por conta, aplicado a um projeto escolhido e trocável, sem gerar um segundo benefício.

## Testes

Os 30 cenários pedidos (carteira, ciclos, não acumulação, preservação de comprados, compra, webhook repetido, consumo sem saldo, reserva/confirmação/estorno total e parcial, idempotência, concorrência, saldo negativo, RLS, ajuste administrativo, reserva órfã, reconciliação) mais estresse de 10 operações simultâneas na mesma carteira. Ao final, auditoria de todas as rotas para garantir que nenhuma consegue consumir IA sem passar pelo motor.

## Entrega

Relatório com tabelas criadas, migração aplicada, serviços e rotas alterados, funcionalidades integradas, regras antigas substituídas, resultado de cada teste e riscos residuais.

## Execução em fases

1. Banco e funções transacionais.
2. Motor, política e carteira.
3. Renovações Free/Pro e pagamentos.
4. Integração das funcionalidades e remoção dos contadores antigos.
5. Interface e painel administrativo.
6. Testes, estresse e auditoria final.
