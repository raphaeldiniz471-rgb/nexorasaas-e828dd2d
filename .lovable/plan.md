# Plano: Nova aba Financeiro — copiloto financeiro pessoal

## Resultado
A aba Financeiro vira um app financeiro próprio da Nexora: onboarding de uma pergunta por vez, tela "Minha conta" com saldo estimado e rendimento, lançamentos rápidos (botão e linguagem natural), movimentações, planejamento (orçamento + objetivos), insights e "Nexora IA" em painel próprio. Tudo salvo no banco, sem dados inventados. A conexão bancária oficial (Pluggy) que já existe continua funcionando como origem "open_finance".

## Fluxo
```text
Financeiro -> (sem conta manual) Onboarding: banco > titular > saldo > rende? > tipo > % CDI > Confirmação
           -> transição suave -> Minha conta
Minha conta: saldo estimado + rendimento | + Novo lançamento (Entrada/Saída; Transferência preparada)
           | Movimentações | Planejar | Insights | Nexora IA (painel)
```

## Mudanças

### 1. Banco de dados (reaproveitando tabelas existentes, só adições)
- `financial_accounts`: novas colunas `holder_name`, `initial_balance`, `balance_source` (manual/import/open_finance), `yield_enabled`, `yield_type` (cdi/fixed/other), `cdi_percentage`, `fixed_rate`, `yield_note`, `last_calculated_at`. O saldo das contas manuais passa a ser derivado das movimentações.
- `financial_transactions`: nova coluna `metadata`, uso de `status` (`posted` = ocorrida, `scheduled` = futura prevista) e `kind` incluindo `transfer`; `source` = manual/import/open_finance.
- Nova `financial_rate_history` (taxa, data de referência, fonte, atualizado em) — leitura para autenticados, escrita só pelo servidor.
- Nova `financial_snapshots` (saldo por conta por dia) para o gráfico de evolução.
- Categorias padrão faltantes (impostos, investimentos, salário, freelance, serviços) e personalizadas por usuário na tabela existente.
- RLS `auth.uid() = user_id` e GRANTs em tudo; nenhuma tabela nova exposta a visitantes.

### 2. Motor financeiro (servidor, separado da tela)
- Saldo estimado = saldo inicial + entradas − saídas ocorridas; transferências entre contas próprias não duplicam dinheiro; futuras não descontam.
- Rendimento: juros compostos diários úteis sobre o saldo de cada dia, usando % do CDI × taxa de referência; hoje / mês / ano. Nunca vira transação.
- Taxa CDI: busca da série oficial do Banco Central (SGS 12), guardada com data e fonte no histórico, atualizada pela rotina financeira já existente. Sem taxa disponível: mostra "taxa de referência indisponível" e não calcula.
- Recorrência: gera o próximo lançamento como "previsto"; ele só conta no saldo quando a data chega (rotina diária existente).

### 3. Telas
- Onboarding dentro da aba, uma pergunta por vez, progresso discreto, campo monetário BRL, opções 100/105/110/120% ou personalizado, confirmação "Sua conta está pronta" e "Entrar no Financeiro".
- Minha conta: banco, titular, "Saldo estimado" (rótulo sempre visível), "+ R$ X de rendimento estimado", seletor de conta e visão consolidada com várias contas.
- Novo lançamento em folha inferior: Entrada ("Quanto entrou?", origem) ou Saída ("Quanto você gastou?", descrição, categoria), com data, pagamento, recorrência e observação; confirmação curta com novo saldo; atualização imediata de saldo, histórico, gráficos, orçamento e objetivos.
- Linguagem natural: "Gastei R$ 35 no mercado hoje" é interpretado por regras próprias (valor, tipo, categoria, data) e mostra cartão de confirmação antes de salvar.
- Movimentações: agrupadas por dia, filtros (período, tipo, categoria, conta, valor) e busca; selos Informado / Importado / Sincronizado / Previsto.
- Seu rendimento: hoje, mês, ano e gráfico de evolução, marcados como estimativa.
- Planejar: orçamentos por categoria com progresso e alerta; objetivos com prazo, contribuição e projeção marcada como projeção.
- Insights curtos com botão "Perguntar à IA" que abre o chat já contextualizado.
- Importação CSV/OFX/PDF reaproveitando o leitor de extratos existente: interpretar, detectar duplicidades, revisar e confirmar antes de salvar.
- Botão "+ Novo lançamento" fixo no celular; alvos de toque grandes; movimento reduzido respeitado.

### 4. Nexora IA
- Painel próprio (tela cheia no celular) com "Seu copiloto financeiro" e as seis sugestões.
- Responde usando somente os dados do próprio usuário (saldo, movimentações, previstos, orçamento, objetivos, rendimento), incluindo "posso comprar isso?" com impacto em saldo, orçamento e objetivos.
- Mantém o consultor sem IA externa já existente (decisão anterior de manter o Financeiro sem IA externa), ampliado para essas perguntas. Se preferir modelo de IA generativo, é uma troca pontual.

### 5. Auditoria final
Testes automáticos do motor (saldo, transferência, futuros, rendimento, interpretação de frases) e verificação real no navegador (desktop e celular): onboarding, entrada, saída, saldo conferido com o banco, histórico, categorias, recorrência, IA, erros e isolamento entre usuários. Correção de tudo que falhar.

## Detalhes técnicos
- Migração aditiva única; funções em `src/lib/finance/*.server.ts` e `finance-ai.functions.ts` com `requireSupabaseAuth`.
- `FinancialConnectionProvider` envolve o `BankingProvider` atual com origens manual/import/open_finance.
- Componentes novos em `src/components/finance/` substituem a central atual em `finance-ai-module.tsx`; aba "Documentos" preservada.
- Rendimento: `(1+CDI_anual)^(1/252)−1` × %CDI por dia útil; taxa fixa anual convertida igual.
