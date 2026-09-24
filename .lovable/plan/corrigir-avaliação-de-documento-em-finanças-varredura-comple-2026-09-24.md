# Corrigir avaliação de documento em Finanças + varredura completa de erros

## Problema
Ao enviar um documento em Finanças > Documentos e tocar em "Avaliar", a Nexora volta para a tela de login. Além disso, o resultado não atualiza saldo, gastos do mês e "quanto sobra" na conta principal.

## Suspeitas (a confirmar no passo 1)
- A avaliação chama a cota de uso (`consumeResource`) por dentro de outra função de servidor, usando o atalho de cliente. Essa chamada vai sem a sessão do usuário, recebe "não autorizado", e a resposta pode fazer o app tratar a sessão como expirada e mandar para o login.
- `getFinanceUsage` é chamado direto no componente, sem `useServerFn`, e pode falhar sem a sessão.
- Arquivo grande (base64 até 28MB) pode estourar o limite da requisição e cair num erro genérico de autenticação.

## Passos
1. Reproduzir com Playwright, logado com sessão real, enviando as fixtures `tests/fixtures/finance` (PDF, OFX, CSV). Registrar rede, console e logs do servidor para confirmar a causa exata.
2. Corrigir a causa confirmada:
   - Trocar a chamada de cota por uma chamada ao helper de servidor (RPC direto com o cliente autenticado), sem passar pelo atalho de cliente.
   - Usar `useServerFn` em `getFinanceUsage`.
   - Garantir que erro 401 de uma função não desloga o usuário: só voltar ao login quando a sessão estiver realmente inválida.
3. Integrar o resultado ao painel financeiro:
   - Após avaliação concluída, oferecer "Aplicar à minha conta" com revisão das transações (sem duplicar pelo checksum/idempotência já existente).
   - Gravar as transações em `financial_transactions` com origem `import` e vínculo ao documento.
   - Invalidar as consultas do painel para saldo estimado, entradas/saídas do mês e "quanto sobra" atualizarem na hora.
   - Nunca inventar valores; só usar números lidos do documento.
4. Varredura como usuário (Playwright, mobile e desktop, sessão real): login, dashboard, IA Builder (criar/editar site), Assistente (níveis, PDF, apostila), Finanças (onboarding, lançamentos, documentos, conexão bancária), créditos/PIX, planos, workspace, Mail Center (owner), apresentação. Registrar cada erro de console, rede e tela.
5. Corrigir cada erro encontrado pela causa, revalidar o fluxo e registrar pendências em `roadmap.md` somente se dependerem de algo externo (ex.: backend pausado, liberação Pluggy).

## Detalhes técnicos
- Arquivos: `src/lib/finance-assistant.functions.ts`, `src/lib/financial-execution.server.ts`, `src/routes/_authenticated/financas.tsx`, `src/routes/_authenticated/route.tsx`, `src/lib/finance/personal.functions.ts`, `src/components/finance/personal-finance-app.tsx`.
- Sem nova arquitetura: reaproveita pipeline de integridade, idempotência por checksum e ledger existentes.
- Verificação final: build OK, testes finance (`finance-pipeline-tests`, `finance-integrity-tests`) passando e fluxo real documento → saldo atualizado conferido na tela.
