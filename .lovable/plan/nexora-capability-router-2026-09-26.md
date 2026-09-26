# Nexora Capability Router

Uma camada central que analisa cada pedido antes de ele chegar aos módulos. Ela responde sempre com uma de três saídas: executar, indicar o lugar certo da Nexora ou explicar claramente o que não existe, sempre com uma alternativa. Ela reaproveita o que já existe: os níveis do Assistente, os planos e créditos, a base de conhecimento, o motor de intenções e o de estudos. Nada é recriado.

## O que o usuário vai notar
- **Criador de Projetos:** se você pedir uma imagem, um vídeo, finanças ou estudos, a Nexora explica que isso fica em outra área e mostra um botão que abre essa área. O projeto atual e o texto que você escreveu continuam guardados.
- **Assistente:** pedidos que não existem na Nexora (como "controle meu videogame") recebem uma resposta honesta com o que a Nexora consegue fazer.
- **Funções de outro nível ou plano:** a Nexora diz em qual nível ou plano a função existe, lista o que você pode usar agora e mostra o botão de upgrade. Nada é feito pela metade.
- **Pedidos vagos:** a Nexora faz uma única pergunta objetiva, por exemplo "Qual é o nome e o segmento da empresa?".
- **Pedidos repetidos:** se você insistir, a resposta fica mais curta em vez de repetir a explicação inteira.
- **Falhas:** quando algo dá errado, a Nexora diz "Tentei executar, mas a ação não foi concluída", oferece "Tentar novamente" e nunca finge que terminou.
- **Nada fica sem resposta:** nenhuma resposta vazia, nenhum erro técnico solto e nenhum carregamento sem fim.

## Etapas
1. **Registro central de capacidades:** um único lugar descreve todos os módulos: Criador de Projetos, Criativos, Vídeos, Assistente, Documentos, Estudos, Finanças, Mail Center, Domínios, CRM, Créditos/Planos e Admin. Para cada um ficam registrados:
   - descrição e funções;
   - planos e níveis permitidos, e permissões;
   - entradas e saídas;
   - endereço dentro da Nexora;
   - situação da função e mensagem de alternativa;
   - módulos relacionados.

   Uma lista separada guarda o que a Nexora não faz (dispositivos, videogame, ligações, compras externas e outros). Um novo módulo entra na Nexora apenas se registrando nesse lugar.
2. **Router:** o caminho de cada pedido é:

   ```text
   texto + área atual + conversa
     -> intenção (sinais e sinônimos, sem IA externa)
     -> capacidade -> módulo dono
     -> plano, nível, créditos e permissões (verificados no servidor)
     -> decisão: executar | outra_area | outro_plano | indisponivel | inexistente | nao_suportado | ambiguo | falta_info | fora_escopo
     -> resposta natural + botões (abrir área, upgrade, tentar de novo)
   ```

   A pontuação combina palavras-chave, sinônimos e o contexto da conversa. Uma mensagem de continuação como "agora coloque uma imagem" herda o assunto do projeto atual.
3. **Integração no Assistente:** o Router roda antes das intenções atuais. Quando decide "executar", o fluxo atual segue sem mudanças.
4. **Integração no Criador de Projetos:** o Router roda antes de criar ou editar e antes de reservar créditos. Os pedidos de outra área saem sem cobrança, com o botão de navegação.
5. **Resposta de reserva e falhas:** isso vale para as duas rotas. Qualquer erro vira a mensagem padrão de "não concluída", com opção de tentar de novo, e o erro é registrado.
6. **Registro das decisões:** cada decisão fica salva numa tabela nova, visível somente para o proprietário e o servidor. O registro inclui:
   - o pedido original e a intenção detectada;
   - o módulo atual e o recomendado;
   - a capacidade, o plano e a decisão;
   - a ferramenta usada, o resultado e o erro ou motivo.

   O Brain da Nexora pode ler essa tabela depois.
7. **Botões no chat:** o chat do Assistente e o do Criador de Projetos mostram os botões enviados pelo Router.
8. **Testes:** testes automáticos para todas as decisões, incluindo os exemplos que você deu: barbearia, imagem de carro, videogame, análise avançada, "cria aqui" repetido e site sem nome. Depois disso, um teste real no app pelas duas conversas.

## Detalhes técnicos
- Novos: `src/lib/capabilities/registry.ts` (fonte única, com tipos e `registerModule`), `router.ts` (puro e testável) e `router.server.ts` (checa plano e nível pelas funções atuais `nexora_effective_plan`, `levels.ts` e créditos, e grava o log).
- O registro reutiliza `CAPABILITY_LEVEL` de `levels.ts` e o catálogo NOKB, sem duplicar essas listas.
- Migração: tabela `capability_router_events` (GRANT para `service_role`, SELECT restrito ao owner via `has_role`, RLS ativo).
- Hooks: `/api/assistant-chat` (antes de `resolveIntentTurn`) e `chatBuilder` em `ai-builder.functions.ts` (antes da reserva de créditos). A resposta ganha o campo `actions: {label, to}[]`.
- Sem IA externa, sem um segundo sistema de login e sem mudança no visual.
