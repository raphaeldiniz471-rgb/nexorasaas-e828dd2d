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
