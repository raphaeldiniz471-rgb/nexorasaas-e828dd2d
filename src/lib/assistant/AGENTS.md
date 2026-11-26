- Veracidade do Assistente: `src/lib/assistant/epistemic.ts` (puro) interpreta a pergunta, triangula fontes por domínio/nível, descarta redes sociais, valores divergentes do consenso e frases implausíveis; `research.server.ts` anexa o veredito e respostas só afirmam o que passou — evita fato inventado ou de fonte única fraca.

- Resumo do dono: `action_kind` "owner_digest" (formatador puro `owner-digest.ts`) só executa com linha `owner` em `user_roles` e lê contagens reais das últimas 24 h pelo cliente admin — evita métricas da plataforma vazarem para outras contas ou serem inventadas.

- Visão do Assistente: `vision.server.ts` usa primeiro a chave direta do Google (GEMINI_API_KEY) e só depois o gateway da Lovable — imagens continuam sendo lidas quando faltam créditos no gateway.
