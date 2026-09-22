# Níveis do Assistente Nexora — implementação completa

## Objetivo
Adicionar **Simples, Médio e Plus** ao Assistente Nexora sem criar outro assistente ou outro motor, preservando a tela atual e tornando as diferenças reais no backend, nas ferramentas disponíveis e na autonomia de execução.

## Estado confirmado
- A página `/assistente` já persiste conversas, mensagens, tarefas, memórias, automações, execuções e atividade, mas usa um fluxo diferente do assistente flutuante.
- O fluxo de confiabilidade, evidências e `RESPONSE_GUARD` existe hoje na rota de chat, enquanto a página completa possui as ações reais. Eles precisam convergir em um único serviço interno para que nível, segurança e qualidade sejam iguais nas duas superfícies.
- As automações atuais salvam `next_run_at` e histórico, porém **não existe disparador em segundo plano**; portanto, hoje uma automação agendada não roda sozinha.
- Não há geração real de PDF no Assistente nem executor de workflows complexos. Esses recursos serão adicionados de verdade, sem mensagens que simulem sucesso.
- Os planos reais são Free, Pro e Pro+, e o catálogo já possui preços e benefícios autoritativos no backend.

## Regra de acesso
- **Free → Simples**.
- **Pro e trial Pro ativo → Simples ou Médio**.
- **Pro+ e proprietário ilimitado → Simples, Médio ou Plus**.
- O usuário poderá escolher qualquer nível abaixo do máximo liberado.
- Ao perder acesso, o backend reduzirá o nível efetivo automaticamente e manterá o histórico.
- Opções bloqueadas mostrarão cadeado e levarão para `/planos`; a interface nunca concederá acesso por conta própria.

## Implementação

### 1. Preferência persistente e autorização central
- Adicionar `assistant_level` ao perfil com valores `simple | medium | plus`, padrão `simple`.
- Bloquear atualização direta dessa coluna para contas comuns, seguindo a proteção já usada pelos campos de plano.
- Criar leitura e alteração autenticadas que calculam no servidor: plano efetivo, níveis permitidos, nível escolhido e nível efetivo.
- Reaproveitar `getBillingState`/entitlements como autoridade e registrar mudanças de nível em `assistant_activity`.
- Incluir o nível efetivo nos logs de turno, mensagens, automações e execuções para auditoria.

### 2. Seletor no header existente
- Inserir o seletor exatamente no canto superior direito do header móvel/desktop do Assistente, alinhado ao título e sem aumentar sua altura.
- Estado fechado compacto: indicador de cor, nome do nível e chevron.
- Popover nativo, acessível e responsivo com as três descrições fornecidas, seleção atual, foco por teclado e estado bloqueado.
- Área de toque adequada, largura limitada à tela e animação curta com suporte a `prefers-reduced-motion`.
- Exibir o mesmo nível efetivo no assistente flutuante, sem criar um segundo estado.

### 3. Um único pipeline do Assistente
- Extrair o turno para um serviço canônico reutilizado pela página completa e pelo assistente flutuante.
- Nesse serviço, combinar o que já existe: intenção/contexto, pesquisa e conhecimento, evidências, memória, planejamento, execução real, verificação, `RESPONSE_GUARD`, persistência e logs.
- Preservar conversas e ações atuais; o widget passará a usar o mesmo nível e as mesmas políticas, sem duplicar regras.
- Enviar sempre o histórico completo da conversa ao motor e manter a mensagem atual como autoridade.
- Usar o motor nativo da Nexora primeiro; integrações externas só entram no Plus, quando indispensáveis e explicitamente autorizadas.

### 4. Capacidades reais por nível
- **Simples:** perguntas gerais, ensino adaptativo, exemplos, exercícios e correção, textos, traduções, cálculos, ideias, resumos, roteiros, análise de anexos, tarefas comuns, pesquisa de conteúdo/vídeos e criação de documentos/PDFs.
- **Médio:** tudo do Simples, mais planos de estudo, cursos/aulas sequenciais, cronogramas, avaliações/gabaritos, adaptação por desempenho, materiais didáticos completos e automações simples de gatilho + ação.
- **Plus:** tudo do Médio, mais workflows com etapas, condições, ramificações, dependências, execução sequencial/paralela segura, retry, validação, monitoramento, correção limitada e conectores autorizados.
- Criar uma matriz central de capacidades e ferramentas. O frontend apenas exibe; o backend rejeita qualquer ferramenta acima do nível efetivo.
- Diferenciar os níveis por ferramentas, limites de planejamento, validação e autonomia — nunca apenas por tamanho ou velocidade da resposta.

### 5. Ensino, progresso, vídeos e PDFs
- Acrescentar ao domínio existente do Assistente registros protegidos para planos de estudo, itens/aulas, progresso e artefatos gerados.
- Criar PDFs reais no backend, armazená-los de forma privada e disponibilizar download autorizado no chat/histórico.
- Permitir transformar conversa, aula, resumo, lista de exercícios, apostila, guia, relatório ou e-book em PDF.
- Usar a pesquisa atual para localizar vídeos relevantes; mostrar título, origem e link verificável, sem afirmar que um vídeo foi assistido ou validado quando não foi.
- Conectar progresso do estudo às automações existentes: aula, exercício, revisão e avaliação permanecem vinculados ao mesmo plano.

### 6. Evolução do motor de automações existente
- Evoluir `assistant_automations` em vez de criar outro motor: adicionar nível requerido, definição versionada do workflow, política de retry, idempotência, estado de execução e vínculo opcional com plano de estudo.
- Ampliar `assistant_automation_runs` com tentativas, etapas, timestamps, saída estruturada e erro seguro.
- Simples não agenda automações; Médio cria fluxos simples; Plus cria fluxos complexos e só executa passos permitidos.
- Executar cada passo com allowlist de ferramentas, validação de entrada/saída e isolamento por usuário.
- Exigir confirmação para ações externas, destrutivas, financeiras ou de publicação; credenciais nunca entram em mensagens ou payloads salvos.

### 7. Execução real em segundo plano
- Criar um único endpoint interno autenticado para reivindicar automações vencidas de todos os usuários, com trava contra execução duplicada.
- Ligar esse endpoint ao agendamento do backend em cadência de cinco minutos, resultando em atraso máximo aproximado de cinco minutos sem depender do navegador aberto.
- Processar em lotes limitados, com lease, idempotência, retry com espera progressiva e retomada segura após falhas.
- Salvar resultado, atualizar histórico/atividade e gerar notificação interna; usar o mecanismo de e-mail já existente apenas quando a preferência do usuário permitir.
- Não reutilizar o worker de execução de aplicações para tarefas do Assistente; ele permanece com sua responsabilidade atual.

### 8. Orquestração externa exclusiva do Plus
- Reutilizar o catálogo/conectores existentes; nunca armazenar chaves no workflow ou no navegador.
- Resolver cada etapa primeiro com capacidades nativas. Se faltar uma integração necessária, informar qual conexão é exigida e por quê, sem pedir credencial desnecessária.
- Só executar um conector após autorização válida do usuário e verificar novamente a permissão no backend.
- Registrar entradas seguras, provedor/conector, status, duração, resultado e falha sem expor segredos.

### 9. Interface de conversa e resultados
- Preservar fundo, tipografia, campo, anexo, envio, navegação e densidade atuais.
- Compor mensagens e campo com os AI Elements já instalados, acrescentando apenas os elementos oficiais ausentes para conversa, carregamento e ferramentas.
- Manter mensagens do Assistente sem bolha colorida, usuário com contraste alto e detalhes de ferramentas recolhidos por padrão.
- Mostrar PDFs, vídeos, planos e execuções como resultados compactos dentro da conversa, sem transformar a tela em painel complexo.

## Banco e segurança
- Fazer migrações aditivas, com `GRANT`, RLS por `auth.uid()` e índices para usuário, vencimento e idempotência.
- Não alterar autenticação, billing, créditos, publicação, equipes, permissões ou históricos existentes.
- Validar propriedade de conversa, automação, plano de estudo, artefato e integração em toda leitura e escrita.
- Não usar função administrativa para leituras comuns; privilégio elevado ficará restrito ao processador interno após autenticar o chamador.

## Validação
- Testes unitários da matriz de acesso, downgrade, roteamento por nível, parser de workflow, idempotência, retries e bloqueio de ferramentas.
- Testes de integração para Free/Pro/Pro+, tentativa de forjar Plus no cliente, duas execuções concorrentes e retomada após falha.
- Fluxos reais: pergunta/aula/PDF no Simples; plano de estudo + automação simples no Médio; workflow com condição/falha/retry no Plus.
- Verificar duas conversas separadas, recarga, persistência do nível e ausência de mistura de mensagens.
- Verificar o agendamento com a página fechada e confirmar resultado, histórico e notificação.
- Playwright desktop e mobile na região indicada da imagem: abertura/seleção/bloqueio/upgrade, sem overflow, sem cobrir o compositor e sem regressão visual.
- Rodar testes direcionados, suíte completa, lint, compilação e verificar logs de build/runtime antes da entrega.
