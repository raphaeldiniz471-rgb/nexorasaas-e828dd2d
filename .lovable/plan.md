# Corrigir "Acesso bloqueado: redirect_uri_mismatch" no login com Google

## Causa
O botão "Entrar com Google" (tela /auth) chama o login Google do backend diretamente. Nesse caminho, o Google recebe um endereço de retorno que não está autorizado nas credenciais gerenciadas e bloqueia com "Erro 400: redirect_uri_mismatch". Isso acontece em qualquer domínio (mynexora.org, nexorasaas.lovable.app).

## Correção
1. Voltar o botão Google para o login gerenciado oficial (`lovable.auth.signInWithOAuth("google")`), que já aceita todos os domínios da Nexora, inclusive o personalizado.
2. Enviar `extraParams: { prompt: "select_account" }` para que a pessoa escolha a conta Google, evitando qualquer tela intermediária desnecessária.
3. Retorno para `window.location.origin` (rota pública); após a sessão confirmada, ir para o painel, mantendo a verificação de limite por IP antes do login.
4. Reconfigurar o provedor Google gerenciado (ferramenta de login social) para garantir que ele esteja ativo.
5. Proteção permanente: um teste que falha se algum código voltar a chamar `supabase.auth.signInWithOAuth` para Google, e uma regra no AGENTS.md.

## Verificação
- Playwright: clicar em "Entrar com Google" e confirmar que abre a tela de escolha de conta do Google (sem redirect_uri_mismatch) no preview.
- Build/typecheck limpos.

## Observação
A tela de autorização vista antes era do fluxo gerenciado; com `prompt: select_account`, a experiência fica a de escolher a conta Google e entrar.
