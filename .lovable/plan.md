# Atualizar o painel de Automações ao conectar a conta

## Problema
Ao concluir a autorização no TikTok/Instagram, a conta é marcada como conectada no banco, mas o painel de publicações nem sempre reflete isso: a conta continua aparecendo como "Aguardando autorização" até o usuário recarregar ou sair e voltar.

## Causas identificadas (verificadas no código)
1. **Atualização só acontece dentro do fluxo local do clique** — `connectSocialAccount` (hub.tsx:20) só chama `refresh()` se a promessa local resolver. No celular, a aba da Nexora fica congelada em segundo plano; se o usuário voltar à aba manualmente (sem a mensagem chegar), o painel nunca é atualizado.
2. **Nenhum ouvinte global** — a escuta de `localStorage`/`BroadcastChannel`/`postMessage` existe apenas dentro da promessa criada no clique em "Conectar/Autorizar". Se o componente foi desmontado ou a promessa se perdeu, o evento de sucesso é ignorado.
3. **Sem retorno visual ao painel** — após conectar, o usuário permanece na mesma tela sem confirmação clara de que a conta passou a "✓ Conectado".

## O que será feito (edições mínimas)

### 1. Ouvinte global no `AutomationsHub` (hub.tsx)
- Adicionar um `useEffect` no componente principal que escuta `storage`, `BroadcastChannel("nexora-social-oauth")` e `message` durante toda a vida do painel.
- Ao receber `socialOAuthConnected`: invalidar a consulta `social-overview` (recarrega contas e status) e mostrar aviso de sucesso "Conta conectada!".
- Ao receber `socialOAuthFailed`: mostrar o motivo do erro.

### 2. Atualização ao voltar à aba
- No mesmo `useEffect`, ouvir o evento `visibilitychange`/`focus`: quando o usuário retornar à aba da Nexora, reler o `localStorage` e invalidar `social-overview` — cobre o caso do celular em que a aba estava congelada.

### 3. Confirmação visual imediata
- Após a conexão resolver (pelo fluxo local ou pelo ouvinte global), a conta passa a exibir "✓ Conectado" com o @ real retornado pela plataforma, sem precisar recarregar a página.
- Manter o comportamento atual de marcar a conta recém-conectada na seleção da automação.

## Arquivos alterados
- `src/components/assistant/workspace/automations/hub.tsx` — único arquivo (ouvinte global + atualização ao voltar à aba).

## Validação
- Build sem erros.
- Teste com Playwright: simular o evento de conexão via `localStorage` e confirmar que o status da conta muda para "✓ Conectado" sem recarregar.
- Orientar nova publicação e teste real no celular.
