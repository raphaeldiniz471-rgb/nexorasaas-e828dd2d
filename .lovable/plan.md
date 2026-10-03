# Nova estrutura de Automações da Nexora

## Objetivo
Transformar **Assistente Nexora → Automações → Minhas Automações** em um catálogo visual premium. Cada item abrirá, dentro do próprio Assistente, um ambiente independente com configuração, execução, acompanhamento e diagnóstico.

## Implementação

### 1. Catálogo “Minhas Automações”
- Tornar **Minhas Automações** a biblioteca das automações disponibilizadas pela Nexora.
- Criar o card protagonista **“Publicação automática nas redes sociais”**, com nome, descrição objetiva, resumo, estado e botão **ABRIR AUTOMAÇÃO**.
- Usar exatamente a imagem anexada como capa oficial, sem regenerar ou alterar a composição; armazená-la como ativo do projeto e exibi-la responsivamente, preservando proporção e qualidade.
- Manter espaço estrutural para novos tipos de automação sem criar cards fictícios.

### 2. Ambiente próprio da publicação social
Ao abrir o card, substituir o catálogo por um ambiente interno da automação, ainda dentro do Assistente, com navegação entre:
- **Visão geral:** estado, próxima e última execução, total de publicações, contas, plataformas e resultados recentes.
- **Configuração:** nome, título, legenda/descrição, hashtags e ajustes por plataforma.
- **Contas e integrações:** TikTok e Instagram por autorização oficial; Kwai no modo assistido já suportado; estrutura extensível.
- **Conteúdo:** seleção dos criativos reais já produzidos ou enviados ao Assistente, respeitando os formatos aceitos por plataforma.
- **Agendamento:** agora, uma vez, recorrente, dias e horários em `America/Sao_Paulo`.
- **Execuções:** agrupamento por execução, mantendo resultado independente para cada plataforma.
- **Histórico:** ativações, pausas, mudanças, tentativas e resultados.
- **Logs e erros:** diagnóstico por plataforma, horário, conta e mensagem de falha, sem expor credenciais.

### 3. Instâncias independentes
- Preservar cada registro atual como uma instância própria, com ID, contas, criativos, configuração, agenda, estado, execuções e permissões isolados por usuário.
- Reutilizar o cadastro e o fluxo existentes para criar ou editar instâncias a partir do ambiente da automação.
- Derivar e exibir os estados pedidos: **Ativa**, **Pausada**, **Configurando**, **Com erro** e **Concluída**, sem perder compatibilidade com os registros existentes.
- Manter falhas isoladas por plataforma: erro no Kwai, por exemplo, não altera um sucesso no TikTok ou Instagram.

### 4. Fechamento e navegação
- Adicionar **X** no canto superior direito do ambiente.
- O X somente fecha o ambiente e retorna ao catálogo; não pausa, exclui, desconecta ou desfaz dados.
- Preservar o fluxo completo dentro de **Assistente Nexora → Automações**, sem nova área principal ou produto separado.

### 5. Histórico operacional real
- Criar um registro protegido de eventos da automação para alterações, ativações, pausas, tentativas e resultados.
- Registrar os eventos nos fluxos reais já existentes, mantendo as execuções por plataforma como fonte dos resultados de publicação.
- Aplicar permissões por proprietário e acesso administrativo de serviço, sem acesso anônimo.

## Experiência visual
- Composição escura e sofisticada alinhada à Nexora, com a capa como principal sinal visual.
- Hierarquia enxuta: **ver → entender → abrir → configurar → ativar → acompanhar**.
- Microinterações discretas, estados claros, áreas roláveis e funcionamento integral em desktop e mobile, sem rolagem horizontal.
- Reutilizar os controles e tokens visuais existentes, evitando aparência de painel administrativo genérico.

## Detalhes técnicos
- Reorganizar o módulo atual em componentes focados para catálogo, ambiente, seções internas e estados, preservando as funções de publicação existentes.
- Ampliar a consulta do ambiente para métricas, últimas execuções e eventos da instância selecionada.
- Adicionar apenas a estrutura de eventos necessária no banco, com `GRANT`, RLS e índices no mesmo migration; as tabelas atuais de contas, instâncias e execuções continuam sendo a base.
- Manter a imagem anexada intacta em bytes e referenciá-la pela infraestrutura de ativos do projeto.

## Validação
- Validar catálogo, abertura, X de retorno, criação/edição, ativação/pausa e estados.
- Validar uma execução com resultados diferentes por plataforma e sua leitura em Execuções, Histórico e Logs.
- Confirmar que nenhuma credencial aparece na interface ou nos registros acessíveis ao navegador.
- Testar visualmente em desktop e no viewport móvel atual, além de conferir compilação e erros em execução.
