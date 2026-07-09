/**
 * Base de Conhecimento oficial da Nexora — usada como fallback do Local Brain
 * quando a KB configurada pelo OWNER está vazia ou não retorna correspondência.
 *
 * Regras:
 *  - Somente informações reais da plataforma.
 *  - Foco 100% em atendimento; Plano Pro é mencionado apenas quando há contexto.
 *  - Escrita clara, educada, profissional e paciente.
 */

export interface NexoraKBEntry {
  title: string;
  content: string;
  keywords: string; // separadas por vírgula
}

export const NEXORA_KB: NexoraKBEntry[] = [
  {
    title: "O que é a Nexora",
    keywords: "o que é nexora, sobre, plataforma, para que serve, o que faz",
    content:
      "A Nexora é uma plataforma tudo-em-um para criar sites, landing pages, páginas de vendas, e-commerces, blogs, portfólios e SaaS com apoio de IA. Você descreve o objetivo, a Nexora gera o projeto, você edita visualmente e publica com um clique.",
  },
  {
    title: "Plano Gratuito",
    keywords: "plano gratuito, grátis, free, teste, começar",
    content:
      "O plano gratuito permite criar projetos, testar a IA, publicar em subdomínio Nexora e usar templates básicos. É ideal para conhecer a plataforma sem custo.",
  },
  {
    title: "Plano Pro",
    keywords: "plano pro, pro, premium, pago, assinatura, upgrade",
    content:
      "O Plano Pro começa a partir de R$ 29,90 por mês e libera recursos adicionais como mais projetos, mais criativos, domínio próprio, recursos avançados de IA e menos limitações. Só faz sentido migrar quando o gratuito ficar apertado para o seu uso.",
  },
  {
    title: "Preços e planos",
    keywords: "preço, preco, valor, quanto custa, planos, mensalidade, custo",
    content:
      "Temos um plano gratuito e o Plano Pro a partir de R$ 29,90/mês. O ideal é começar pelo gratuito e migrar para o Pro só quando você realmente precisar dos recursos extras.",
  },
  {
    title: "Criar um projeto",
    keywords: "criar projeto, novo projeto, começar, iniciar",
    content:
      "Para criar um projeto: acesse o Dashboard, clique em \"Novo projeto\", descreva o objetivo (ex.: landing de curso, e-commerce de moda) e a IA monta a estrutura inicial. Depois é só editar e publicar.",
  },
  {
    title: "Criar site com IA",
    keywords: "criar site, gerar site, ai builder, ia site, site com ia",
    content:
      "No AI Builder você descreve o site que quer em linguagem natural. A Nexora escolhe layout, cria os textos e monta as seções. Você pode refinar cada bloco depois no editor.",
  },
  {
    title: "Landing pages e páginas de vendas",
    keywords: "landing page, página de vendas, captura, lead, copy",
    content:
      "A Nexora gera landing pages e páginas de vendas otimizadas para conversão, com blocos de headline, prova social, oferta, FAQ e CTA. Você pode trocar textos, imagens e cores no editor visual.",
  },
  {
    title: "E-commerce e marketplace",
    keywords: "ecommerce, e-commerce, loja, marketplace, produtos, carrinho",
    content:
      "É possível criar lojas com catálogo, carrinho e checkout usando os blocos de e-commerce. Para marketplace multi-vendedor os recursos são liberados no Plano Pro.",
  },
  {
    title: "Blog",
    keywords: "blog, artigos, posts, conteúdo",
    content:
      "O módulo de blog permite publicar artigos com editor rico, categorias, SEO automático e imagens geradas por IA. Fica dentro do próprio site publicado.",
  },
  {
    title: "SaaS e portfólio",
    keywords: "saas, portfolio, portfólio",
    content:
      "Você pode montar sites de SaaS (com seções de features, pricing e login) e portfólios profissionais usando templates prontos ou pedindo para a IA gerar.",
  },
  {
    title: "Geração de imagens",
    keywords: "gerar imagem, imagens, banco de imagens, foto, ilustração",
    content:
      "A Nexora gera imagens sob demanda a partir de um prompt: hero, produto, ilustração, avatar. As imagens ficam salvas na sua biblioteca e podem ser reutilizadas.",
  },
  {
    title: "Criativos e anúncios",
    keywords: "criativos, anúncios, ads, campanhas, criativo",
    content:
      "O módulo de Criativos gera variações de imagem e copy para anúncios (Meta, Google, TikTok). Você aprova, exporta e usa nas suas campanhas.",
  },
  {
    title: "Editor visual",
    keywords: "editor, editar, mudar cor, alterar texto, personalizar",
    content:
      "O editor é visual: clique no bloco, altere textos, imagens, cores e espaçamentos. Todas as alterações são salvas automaticamente e refletidas em tempo real no preview.",
  },
  {
    title: "Publicação",
    keywords: "publicar, publicação, colocar no ar, deploy",
    content:
      "Para publicar: abra o projeto, clique em \"Publicar\" no topo. O site fica no ar em um subdomínio Nexora imediatamente. Você pode conectar um domínio próprio depois.",
  },
  {
    title: "Domínio próprio",
    keywords: "domínio, dominio, domínio próprio, url personalizada, conectar domínio",
    content:
      "Você pode conectar um domínio próprio em Configurações → Domínios: aponte os DNS conforme as instruções da tela. A propagação leva de minutos a algumas horas. Domínio próprio é um recurso do Plano Pro.",
  },
  {
    title: "Armazenamento",
    keywords: "armazenamento, espaço, storage, arquivos, mídia",
    content:
      "Cada projeto tem um espaço de armazenamento para imagens, vídeos e arquivos. No plano gratuito o espaço é limitado; o Pro oferece muito mais.",
  },
  {
    title: "Compartilhamento e equipes",
    keywords: "compartilhar, equipe, time, colaborar, convite",
    content:
      "Você pode convidar pessoas para colaborar em um projeto pela aba Equipe. Cada membro entra com o próprio login e edita conforme a permissão.",
  },
  {
    title: "Dashboard",
    keywords: "dashboard, painel, tela inicial, resumo",
    content:
      "O Dashboard mostra seus projetos, uso de créditos, publicações e atalhos para criar sites, criativos e imagens.",
  },
  {
    title: "Templates e biblioteca",
    keywords: "template, modelo, biblioteca, exemplos",
    content:
      "A Biblioteca traz templates prontos por categoria (curso, serviço, loja, SaaS, portfólio). Escolha um, personalize e publique.",
  },
  {
    title: "Estoque de criativos",
    keywords: "estoque, banco de criativos, criativos salvos",
    content:
      "Todos os criativos e imagens gerados ficam salvos no seu estoque. Você reaproveita entre projetos sem gastar créditos de novo.",
  },
  {
    title: "Login e cadastro",
    keywords: "login, entrar, cadastro, cadastrar, criar conta, sign up",
    content:
      "Para criar conta: clique em \"Cadastrar\", informe e-mail e senha ou entre com Google. Para acessar: clique em \"Entrar\" e use suas credenciais.",
  },
  {
    title: "Recuperação de senha",
    keywords: "esqueci a senha, recuperar senha, resetar senha, senha nova",
    content:
      "Na tela de login, clique em \"Esqueci minha senha\", informe seu e-mail e siga o link que enviamos. Se não chegar em alguns minutos, verifique a caixa de spam.",
  },
  {
    title: "Pagamento e assinatura",
    keywords: "pagamento, cobrar, assinar, assinatura, cartão, boleto, pix",
    content:
      "A assinatura do Plano Pro é feita por cartão de crédito, com cobrança mensal recorrente. Você pode ver e alterar o método em Configurações → Pagamentos.",
  },
  {
    title: "Cancelamento, upgrade e downgrade",
    keywords: "cancelar, cancelamento, upgrade, downgrade, mudar plano",
    content:
      "Você pode fazer upgrade, downgrade ou cancelar a assinatura a qualquer momento em Configurações → Plano. O acesso segue ativo até o fim do período pago.",
  },
  {
    title: "Segurança e privacidade",
    keywords: "segurança, seguranca, privacidade, lgpd, dados, senha segura",
    content:
      "Seus dados são armazenados com criptografia, senhas ficam com hash e o acesso é protegido por sessões seguras. Você pode excluir a conta e os dados a qualquer momento.",
  },
  {
    title: "Erros comuns",
    keywords: "erro, bug, deu erro, não funciona, quebrou, travou",
    content:
      "A maioria dos erros se resolve com estes passos: 1) recarregar a página; 2) sair e entrar de novo; 3) tentar em outro navegador; 4) limpar o cache. Se persistir, me diga a tela e a ação exata para eu te orientar melhor.",
  },
  {
    title: "Suporte humano",
    keywords: "suporte, atendente, humano, falar com alguém, ajuda humana",
    content:
      "Se precisar, posso encaminhar seu caso para um atendente humano. Me conta primeiro o que está acontecendo — muitas vezes resolvemos aqui mesmo, sem espera.",
  },
  {
    title: "Atualizações da plataforma",
    keywords: "atualização, novidade, mudou, nova versão",
    content:
      "A Nexora recebe atualizações constantes. Sempre que uma novidade é lançada, ela aparece automaticamente na sua conta — não precisa reinstalar nada.",
  },
  {
    title: "Como funciona a IA da Nexora",
    keywords: "ia, inteligência artificial, como funciona ia, ai builder, gerar com ia",
    content:
      "A IA da Nexora entende o objetivo do seu projeto e gera estrutura, textos, imagens e sugestões de design. Você mantém controle total: pode aceitar, editar ou refazer qualquer bloco pelo editor visual.",
  },
  {
    title: "Diferença entre plano gratuito e Pro",
    keywords: "diferença, comparar planos, gratuito vs pro, o que muda, vale a pena",
    content:
      "No gratuito você cria, testa, publica em subdomínio Nexora e usa recursos essenciais. No Pro você libera domínio próprio, mais projetos, mais criativos, mais armazenamento e recursos avançados de IA. Só faz sentido migrar quando o gratuito ficar apertado.",
  },
  {
    title: "Como conectar meu domínio",
    keywords: "como conectar dominio, apontar dns, dns, cname, registro.br, godaddy",
    content:
      "Vá em Configurações → Domínios, clique em \"Conectar domínio\", informe o endereço (ex.: seusite.com) e siga as instruções de DNS mostradas na tela (normalmente um registro A ou CNAME). A propagação pode levar de minutos até algumas horas.",
  },
  {
    title: "Meu site não está aparecendo online",
    keywords: "site fora do ar, não abre, não carrega, offline, erro publicação",
    content:
      "Verifique se você clicou em \"Publicar\" e se o status está como Publicado. Se conectou um domínio próprio, aguarde a propagação de DNS. Ainda assim, tente abrir em uma aba anônima para descartar cache do navegador.",
  },
  {
    title: "Como editar textos e imagens",
    keywords: "editar texto, trocar imagem, mudar foto, alterar conteúdo, personalizar bloco",
    content:
      "No editor, clique diretamente no texto para escrever, ou na imagem para trocar por upload, biblioteca ou gerar uma nova com IA. Tudo é salvo automaticamente.",
  },
  {
    title: "Como mudar cores e fontes",
    keywords: "mudar cor, cores, paleta, fontes, tipografia, tema",
    content:
      "No editor abra o painel de Design (ou Tema) e ajuste cores primária, secundária, fundo e tipografia. As mudanças aplicam ao site inteiro instantaneamente.",
  },
  {
    title: "Como adicionar seções e blocos",
    keywords: "adicionar seção, novo bloco, incluir bloco, seções extras",
    content:
      "No editor clique em \"+\" entre as seções, escolha o tipo de bloco (hero, features, depoimentos, FAQ, CTA, formulário, etc.) e ele entra pronto. Depois é só personalizar.",
  },
  {
    title: "Formulários e captura de leads",
    keywords: "formulário, capturar lead, contato, inscrição, newsletter",
    content:
      "Adicione um bloco de formulário e configure os campos (nome, e-mail, telefone, mensagem). Os envios ficam salvos na sua área de Leads e você pode exportar quando quiser.",
  },
  {
    title: "SEO — como aparecer no Google",
    keywords: "seo, google, aparecer no google, ranquear, título da página, meta descrição",
    content:
      "Cada página tem campos de SEO: título, descrição e imagem de compartilhamento. Preencha-os em Configurações da página. A Nexora também gera sitemap e URLs amigáveis automaticamente.",
  },
  {
    title: "Como funcionam os créditos de IA",
    keywords: "créditos, creditos, consumo, cotas, limite ia",
    content:
      "Cada geração de site, imagem ou criativo consome créditos. Você vê seu saldo no Dashboard. No Plano Pro os créditos são bem maiores.",
  },
  {
    title: "Excluir projeto ou conta",
    keywords: "excluir projeto, apagar projeto, deletar conta, excluir conta, remover",
    content:
      "Para apagar um projeto: abra o projeto → Configurações → Excluir. Para excluir sua conta: Configurações da conta → Excluir conta. Essa ação é definitiva.",
  },
  {
    title: "Recuperar projeto excluído",
    keywords: "recuperar projeto, restaurar, apaguei sem querer, voltar projeto",
    content:
      "Projetos excluídos ficam por um tempo limitado na Lixeira do Dashboard. Se ainda estiver lá, é só clicar em \"Restaurar\". Depois desse prazo a exclusão é definitiva.",
  },
  {
    title: "Trocar e-mail ou senha",
    keywords: "trocar email, alterar senha, mudar login, atualizar conta",
    content:
      "Em Configurações da conta você pode alterar seu e-mail, senha, foto e dados de perfil a qualquer momento.",
  },
  {
    title: "Nota fiscal e faturas",
    keywords: "nota fiscal, nf, fatura, recibo, comprovante",
    content:
      "As faturas do Plano Pro ficam disponíveis em Configurações → Pagamentos → Histórico. Você pode baixá-las quando precisar.",
  },
  {
    title: "Reembolso",
    keywords: "reembolso, devolução, estorno, cancelar cobrança",
    content:
      "Pedidos de reembolso seguem a política vigente informada no ato da assinatura. Me passe o motivo e a data do pagamento que eu encaminho para o time responsável.",
  },
  {
    title: "Integrações",
    keywords: "integração, integrações, api, webhook, zapier, ferramentas externas",
    content:
      "A Nexora suporta integrações via formulários, links externos e webhooks. Integrações avançadas com APIs de terceiros estão sendo expandidas — me diga a ferramenta que você usa que eu confirmo o suporte.",
  },
  {
    title: "Idiomas do site",
    keywords: "idioma, tradução, multilíngue, inglês, espanhol",
    content:
      "Você pode escrever o conteúdo em qualquer idioma. A IA gera textos no idioma que você pedir. Suporte a múltiplos idiomas dentro do mesmo site está em evolução.",
  },
  {
    title: "Site responsivo (celular)",
    keywords: "celular, mobile, responsivo, smartphone, ajustar mobile",
    content:
      "Todos os sites gerados são responsivos por padrão. No editor você pode alternar entre visualização desktop e mobile para ajustar detalhes específicos de cada tela.",
  },
  {
    title: "Analytics e métricas",
    keywords: "analytics, métricas, visitas, estatísticas, dados do site",
    content:
      "Cada projeto tem um painel com visitas, origem do tráfego e conversões básicas. Para relatórios avançados, você pode conectar Google Analytics nas configurações da página.",
  },
  {
    title: "Como pedir uma funcionalidade",
    keywords: "sugestão, sugestão de recurso, feature request, pedir novidade",
    content:
      "Adoramos sugestões! Me conte o que você gostaria de ver na plataforma que eu registro seu feedback para o time de produto.",
  },
  {
    title: "Segurança do site publicado",
    keywords: "https, ssl, certificado, seguro, cadeado",
    content:
      "Todo site publicado na Nexora recebe certificado HTTPS automaticamente, incluindo domínios próprios conectados corretamente.",
  },
  {
    title: "Duplicar projeto",
    keywords: "duplicar, copiar projeto, clonar, replicar site",
    content:
      "No Dashboard, clique nos três pontos do projeto e escolha \"Duplicar\". Ele cria uma cópia independente que você pode editar sem afetar o original.",
  },
  {
    title: "Backup e versões",
    keywords: "backup, versão, versões, restaurar versão, histórico",
    content:
      "A Nexora mantém histórico de alterações do projeto. Você pode voltar para uma versão anterior pelo menu de histórico do editor.",
  },
  {
    title: "Contato comercial",
    keywords: "contato comercial, vendas, empresa, parceria",
    content:
      "Para conversas comerciais, parcerias ou uso corporativo, me passe seu nome, empresa e um resumo do que precisa que eu direciono para o time responsável.",
  },
];

/**
 * Gatilhos padrão da Nexora — servem quando o OWNER ainda não configurou os próprios.
 * Os gatilhos personalizados definidos no painel têm sempre prioridade.
 */
export const NEXORA_DEFAULT_TRIGGERS = [
  {
    match: "quero falar com humano",
    mode: "contains" as const,
    response: "Claro, {nome}! Antes de transferir, me conta rapidamente o que está acontecendo? Muitas vezes consigo resolver aqui mesmo, sem você precisar esperar.",
    priority: "alta" as const,
    active: true,
  },
];
