# Remover limite de contas por IP e corrigir cadastro (Google e e-mail)

## Causa
- "SIGNUP_IP_GUARD_FAILED: error code 1016" e "Falha ao entrar com Google" vêm da verificação de IP que roda antes de criar a conta. Quando o servidor de dados não responde (pausado/acordando), essa verificação falha e bloqueia tudo — inclusive o botão do Google, que chama a checagem de IP antes de abrir o Google.

## O que será feito
1. **Tirar o limite por IP de vez**
   - Cadastro por e-mail/senha passa a criar a conta direto, sem reserva/checagem de IP.
   - Botão "Continuar com Google" deixa de chamar a checagem de IP; abre o Google imediatamente.
   - Depois do login com Google/convite, a etapa que removia contas "excedentes" do mesmo IP é desligada (nenhuma conta é apagada).
   - Mesmo ajuste na página de convite (`saas.invite`), que também usa o cadastro protegido.
2. **Mensagens claras em vez de códigos**
   - Erros técnicos (1016, falha de rede, servidor dormindo) viram "Não foi possível conectar agora, tente novamente em instantes", com uma nova tentativa automática.
   - Erro do Google mostra o motivo real quando houver.
3. **Garantir o servidor ativo** e testar: criar conta com e-mail, entrar, e abrir o fluxo do Google no app.
4. Atualizar a memória do projeto: remover a regra "máximo 5 contas por IP" (o pedido agora é sem limite).

## Detalhes técnicos
- `src/lib/signup-guard.functions.ts`: `signupWithIpGuard` sem `reserveSignupSlot/commit/release`; `checkSignupIpAllowance` e `enforceSignupIpPolicy` retornam sempre `allowed: true` (mantém a assinatura para não quebrar chamadas).
- `src/routes/auth.tsx`: remover chamada a `checkSignupIpAllowance` em `handleGoogle`; mapear erros de rede/1016 em `friendlyAuthError` com retry único.
- Tabelas/RPCs de IP permanecem no banco sem uso (sem migração destrutiva).
- Memória: apagar `mem://features/ip-account-limit.md` e a linha Core correspondente.
