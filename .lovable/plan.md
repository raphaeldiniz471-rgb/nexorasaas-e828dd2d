## Objetivo
Cobrar **20 créditos Nexora** do cliente a cada site gerado em `src/lib/site-generator.functions.ts`, com reserva antes da chamada de IA, estorno em caso de falha, e bloqueio com CTA "Comprar créditos" quando não houver saldo. Admins/`hasUnlimitedCredits` ficam isentos (mesmo padrão do AI Builder).

## Mudanças

### 1. `src/lib/site-generator.functions.ts` (edição mínima)
- Antes da chamada à IA:
  - Ler `profiles.hasUnlimitedCredits` do `userId`.
  - Se não tiver: chamar RPC `ai_builder_reserve_credits(_user_id, _amount: 20, _project_id: null, _description: "Gerador de Site · 20 créditos")`.
  - Se RPC retornar erro `NEXORA_NO_CREDITS`: retornar `{ ok: false, code: "NO_CREDITS", message: "Você não tem créditos Nexora suficientes (20 necessários)." }` em vez de lançar.
- Adicionar helper `refund(reason)` que chama `ai_builder_refund_credits` (20 cr) — chamado em todos os `catch` de transient/402/parse/save fail (mesmo padrão do AI Builder, linhas 554–671).
- Manter o tratamento de 402 que já existe, agora também estornando.

### 2. `src/routes/gerador.tsx` (UI mínima)
- Quando a resposta vier com `code: "NO_CREDITS"`, mostrar modal/toast com:
  - Mensagem do erro
  - Botão **"Comprar créditos"** → navega para a página existente de pacotes Nexora (rota já existente, ex.: `/creditos` ou `/planos` — confirmar no roteamento atual).

### 3. Nenhuma migração nova
Reutilizamos as RPCs já existentes `ai_builder_reserve_credits` e `ai_builder_refund_credits` (genéricas o suficiente; `_project_id` aceita null). Sem mudança de schema.

## Detalhes técnicos

- Custo fixo: `const SITE_COST = 20;`
- Isenção: `profile.hasUnlimitedCredits === true` pula reserve/refund (não cobra nada).
- Fluxo:
  1. reserve(20) → se falhar, retorna NO_CREDITS (sem chamar IA).
  2. chamada IA com retry chain já existente.
  3. sucesso → mantém débito.
  4. qualquer falha (524, 402, parse inválido, save fail) → `refund(20)` e propaga erro amigável.
- Botão "Comprar créditos" precisa apontar para a rota existente de pacotes; confirmo o caminho exato ao implementar (`/creditos`, `/planos` ou similar).

## Impacto
- Custo de IA continua saindo do seu saldo Lovable, mas agora cada site **debita 20 cr Nexora do cliente**, alinhando consumo do cliente ao custo real.
- Admins e usuários ilimitados não são afetados.
- Sem migração de banco; só edição em 2 arquivos.