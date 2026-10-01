# Nexora Experience Engine — plano de implementação

## Objetivo
Transformar a personalização já existente em uma camada global única, persistida no Lovable Cloud, que controla estilo, densidade, interação, idioma e comportamento das experiências Nexora sem duplicar aplicações ou remover recursos.

## Estado confirmado
- O app já possui um `SettingsProvider` global, três temas básicos, tokens semânticos e tradução de interface para pt-BR, inglês e espanhol.
- O perfil ainda não possui os campos de onboarding, estilo de experiência, objetivos e idioma preferido pedidos.
- Login por Google e e-mail/senha hoje segue diretamente ao Dashboard; não existe gate central de primeiro acesso.
- Assistente, documentos, Slides e Educação ainda têm instruções e textos gerados fixos em português em pontos centrais.
- A tabela de perfis já possui isolamento por usuário; os novos campos podem ser adicionados de forma incremental.

## Implementação

### 1. Perfil e persistência
- Adicionar ao perfil, preservando todos os dados atuais: `display_name`, `onboarding_completed`, `onboarding_version`, `experience_style`, `preferred_language`, `user_type`, `role_context`, `team_size`, `primary_goals` e preferências condicionais.
- Manter `full_name` compatível e sincronizado com `display_name` durante a transição.
- Aplicar valores padrão seguros: estilo profissional, pt-BR e onboarding pendente somente para contas que ainda não possuem personalização concluída.
- Atualizar permissões para cada usuário ler e editar apenas seus próprios campos personalizáveis, sem liberar plano, créditos ou privilégios.
- Criar armazenamento privado de avatar com validação de tipo/tamanho e acesso restrito ao proprietário; preservar avatar do Google quando disponível.

### 2. Gate de primeiro acesso
- Centralizar a decisão no layout autenticado: carregar perfil uma vez e direcionar contas incompletas ao onboarding antes de qualquer área comum.
- Manter exceções corretas para proprietário e troca obrigatória de senha.
- Unificar os retornos de Google, confirmação de e-mail e login normal para o mesmo fluxo: autenticação → identidade → perfil → onboarding ou destino autorizado.
- Evitar flashes do Dashboard, loops de redirecionamento e consultas repetidas.

### 3. Onboarding personalizado
- Criar uma única experiência em tela cheia, responsiva e retomável, com progresso salvo por etapa:
  1. nome de exibição;
  2. avatar opcional;
  3. forma de uso e pergunta condicional necessária;
  4. objetivos principais com múltipla seleção;
  5. comparação visual entre Profissional, Prática e Lúdica;
  6. idioma principal;
  7. revisão e conclusão.
- Aplicar a prévia de estilo imediatamente, com seleção destacada e transição suave.
- Validar entradas, permitir voltar sem perder respostas e só concluir após persistência confirmada.

### 4. Experience Engine global
- Evoluir o provider atual em vez de criar outro motor paralelo.
- Mapear compatibilidade dos temas antigos para os novos estilos: preto → Profissional, branco → Prática, azul → Profissional como fallback seguro.
- Aplicar no elemento raiz atributos de experiência, idioma, densidade e movimento, com cache local apenas para inicialização rápida e banco como fonte de verdade.
- Criar tokens centrais para radius, espaçamento, densidade, superfície, borda, sombra, sidebar, botões, feedback e velocidade de animação.
- Definir três identidades completas:
  - **Profissional:** dark premium, contraste controlado, hierarquia forte, sombras e movimento discretos.
  - **Prática:** maior densidade, ações diretas, layout eficiente, pouca ornamentação e feedback rápido.
  - **Lúdica:** mais cor e expressão, estados visuais ricos e microinterações, mantendo credibilidade profissional.
- Fazer componentes compartilhados consumirem os tokens existentes, sem recriar cada página.
- Respeitar `prefers-reduced-motion` e manter desempenho em celular e desktop.

### 5. Idioma global
- Padronizar os códigos `pt-BR`, `pt-PT`, `en`, `es`, `fr`, `de` e `it`, com normalização automática dos valores antigos `en-US` e `es-ES`.
- Expandir o sistema de tradução existente e manter pt-BR como fallback explícito para chaves ausentes.
- Cobrir onboarding, navegação, configurações, botões, estados vazios, carregamento, erros, modais, tooltips e notificações.
- Preservar nomes de marca, dados do usuário, código, URLs e conteúdo marcado para não traduzir.
- Atualizar o idioma do documento e os formatos de data/número conforme a preferência.

### 6. IA e conteúdo gerado
- Criar um resolvedor server-side único de preferências para Assistente, Brain e motores internos.
- Injetar idioma predominante e nome de exibição no contrato de cada execução autenticada, sem confiar em valores enviados pelo navegador.
- Permitir acompanhar deliberadamente o idioma da conversa, mantendo a preferência como padrão.
- Propagar o idioma para documentos, PDFs, Slides, cursos, materiais educacionais, voz e criadores.
- Remover instruções centrais fixas em português onde elas contradizem a preferência, sem alterar regras de segurança, fidelidade, pedagogia ou créditos.
- Registrar no artefato gerado o idioma efetivamente usado para rastreabilidade e edição posterior.

### 7. Configurações e perfil
- Adicionar “Personalização” às Configurações, reutilizando os mesmos controles e validações do onboarding.
- Permitir alterar nome, avatar, estilo, idioma, forma de uso e objetivos; mudanças visuais e linguísticas entram em vigor sem recarregar a página.
- Oferecer “Refazer personalização” sem apagar projetos, créditos, histórico, cursos, documentos ou arquivos.
- Atualizar saudações do Dashboard, Assistente e notificações para usar `display_name` com fallback seguro.

### 8. Aplicação transversal
- Adaptar primeiro os componentes globais compartilhados: raiz, sidebar, header, botões, cards, formulários, menus, modais, tabelas, loading e estados vazios.
- Verificar Dashboard, Assistente/Brain, Criadores, Editor, PDFs, Slides, Cursos, Automação, Analytics, Billing, Perfil e Configurações para remover exceções visuais ou linguísticas que impeçam a experiência global.
- Não alterar regras de negócio, dados, rotas funcionais, créditos, billing, RLS ou conteúdo educacional além da propagação das preferências.

## Detalhes técnicos
- Migração aditiva única para perfil e avatar, com `GRANT`, RLS e validações no mesmo conjunto de mudanças.
- Preferências carregadas em uma consulta cacheada e compartilhada; atualização otimista com reconciliação do banco.
- Gate protegido continua client-side, compatível com a sessão atual e sem consultas autenticadas durante prerender.
- Nenhuma função privilegiada será usada para leitura comum de perfil.
- Decisões estruturais serão registradas em `AGENTS.md`; acompanhamento das etapas em `roadmap.md`.

## Validação final
- Testar contas novas por e-mail/senha e Google: cadastro → onboarding → persistência → Dashboard personalizado.
- Testar conta existente, retorno de sessão, onboarding retomado e alteração posterior em Configurações.
- Verificar os três estilos e sete idiomas em celular, tablet e desktop, sem overflow ou sobreposição.
- Confirmar que Assistente, documento/PDF, Slides e curso novo usam o idioma salvo e acompanham outro idioma quando solicitado na conversa.
- Confirmar avatar do Google, upload privado e fallback sem imagem.
- Validar isolamento entre usuários, console/rede sem erros, compilação limpa e ausência de regressão em login, créditos, projetos, cursos e histórico.
