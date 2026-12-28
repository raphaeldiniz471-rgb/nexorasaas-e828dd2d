- Veracidade do Assistente: `src/lib/assistant/epistemic.ts` (puro) interpreta a pergunta, triangula fontes por domínio/nível, descarta redes sociais, valores divergentes do consenso e frases implausíveis; `research.server.ts` anexa o veredito e respostas só afirmam o que passou — evita fato inventado ou de fonte única fraca.

- Resumo do dono: `action_kind` "owner_digest" (formatador puro `owner-digest.ts`) só executa com linha `owner` em `user_roles` e lê contagens reais das últimas 24 h pelo cliente admin — evita métricas da plataforma vazarem para outras contas ou serem inventadas.

- Visão do Assistente: `vision.server.ts` usa primeiro a chave direta do Google (GEMINI_API_KEY) e só depois o gateway da Lovable — imagens continuam sendo lidas quando faltam créditos no gateway.

- Cálculo por código: `code/route.ts` (puro) decide texto × código, envia à IA só a estrutura dos dados (colunas + 3 exemplos) e valida script e saída `{metrics, table, notes}`; `code/run.ts` executa no sandbox e corrige até o limite de tentativas, só falhas do próprio script — número nunca chega ao usuário sem execução válida, e dados completos nunca vão para a IA.
- Cálculo no chat: só `chat-view.tsx` (Conversas) roda `runCodePipeline` antes do envio e manda `codeResult`; `sendAssistantMessage` valida por `code/present.ts`, responde com `codeSummary` (sem chamada de IA) e salva em `actions.code`, exibido por `code-result-card.tsx`; voz, imagem e integração ignoram; falha do cálculo → resposta normal — resultado do navegador é apresentação, não atestado do servidor nem autoridade financeira.
