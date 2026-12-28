# Plano: Login Google direto pela Nexora (sem tela da Lovable)

## Problema
Ao entrar na Nexora e tocar em "Entrar com Google", o app abre a tela de autorização da Lovable (vable.dev — a tela do print, com "Bater papo" e "Publicar") em vez do fluxo normal de login da Nexora. A causa está em `src/routes/auth.tsx`, que usa `lovable.auth.signInWithOAuth("google", ...)` — essa integração passa pelo OAuth da Lovable.

## Solução
Trocar o login com Google para o fluxo nativo do backend (Supabase Auth), que abre direto a tela de conta do Google e retorna para a Nexora:

1. **Configurar o provedor Google** no backend com a ferramenta de configuração de login social (client ID/secret do Google já existentes no projeto ou solicitados se ausentes).
2. **Editar `src/routes/auth.tsx`**:
   - Remover o import de `@/integrations/lovable`.
   - Substituir `lovable.auth.signInWithOAuth("google", ...)` por `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback` } })`.
   - Manter intactos: verificação de limite de IP, email/senha, recuperação de senha e o callback `/auth/callback`.
3. **Verificar** build/typecheck e o fluxo de login no preview.

## Resultado esperado
Entrar na Nexora abre o painel de auth normal; o Google abre a tela oficial de contas do Google e volta logado para a Nexora — sem passar pela tela da Lovable.
