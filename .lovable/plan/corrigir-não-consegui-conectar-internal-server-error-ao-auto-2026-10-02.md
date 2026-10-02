# Corrigir "Não consegui conectar — Internal server error" ao Autorizar

## Diagnóstico atual (parcial, ainda não confirmado)
- O erro genérico vem do tratamento global de erros do servidor, que troca qualquer falha por uma página 500 e esconde a mensagem real (ex.: "Instagram ainda não configurado", "Conta inválida", recusa do TikTok).
- As credenciais do Instagram ainda são valores provisórios de 1 caractere — ao autorizar uma conta Instagram, a URL oficial é montada com um ID inválido ou a troca do código falha.
- Os logs da última hora não registraram a mensagem exata, então a causa final será confirmada no passo 1.

## Passos
1. Reproduzir: entrar como você no preview, abrir Automações → Redes sociais, clicar em Autorizar (TikTok e Instagram) e capturar a resposta real do servidor.
2. Corrigir o tratamento global de erros para não mascarar erros das ações do app (só páginas recebem a tela 500); a mensagem real chega ao usuário.
3. Nas funções de conexão: devolver erros claros em português (credencial ausente/inválida, conta não encontrada, plataforma recusou, retorno não cadastrado), validar credenciais (rejeitar valores provisórios) e registrar a causa no log do servidor.
4. Garantir que o endereço de retorno seja sempre `https://mynexora.org/oauth/social/return` no site publicado (e o do preview no preview), igual ao cadastrado nos painéis.
5. Corrigir a causa confirmada no passo 1 e testar de novo o fluxo até abrir a página oficial do TikTok/Instagram.
6. Se a causa for credencial do Instagram, pedir as chaves reais pelo formulário seguro.

## Detalhes técnicos
- `src/start.ts`: no `errorMiddleware`, relançar erros de requisições `/_serverFn/` em vez de retornar HTML 500.
- `src/lib/social/oauth.functions.ts` / `oauth.server.ts`: `console.error` com contexto, mensagens tipadas, `oauthCredentials` rejeita valores com menos de 5 caracteres.
- Validar com Playwright usando sessão real; verificar a URL gerada de autorização.
