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
 * Gatilhos oficiais da Nexora — cobertura ampla de perguntas frequentes.
 * O OWNER pode carregar todos com 1 clique no painel do chatbot.
 */
export interface NexoraTrigger {
  match: string;
  mode: "contains" | "exact" | "starts" | "regex";
  response: string;
  priority: "alta" | "media" | "baixa";
  active: boolean;
}

export const NEXORA_DEFAULT_TRIGGERS: NexoraTrigger[] = [
  // Atendimento humano / suporte
  { match: "quero falar com humano", mode: "contains", response: "Claro, {nome}! Antes de transferir, me conta rapidamente o que está acontecendo? Muitas vezes consigo resolver aqui mesmo, sem você precisar esperar. Se ainda assim preferir, faço o encaminhamento na hora.", priority: "alta", active: true },
  { match: "falar com atendente", mode: "contains", response: "Sem problema, {nome}. Vou registrar seu pedido para um atendente humano. Enquanto isso, posso adiantar sua dúvida por aqui?", priority: "alta", active: true },
  { match: "suporte", mode: "contains", response: "Estou aqui como suporte oficial da Nexora, {nome}. Me conta o que aconteceu com detalhes (mensagem de erro, tela, o que estava fazendo) que eu te oriento passo a passo.", priority: "media", active: true },

  // Preços / planos
  { match: "quanto custa", mode: "contains", response: "A Nexora tem um plano gratuito para você começar sem custo e o Plano Pro a partir de R$ 29,90/mês, que libera mais projetos, domínio próprio, mais IA e menos limitações. Quer que eu te ajude a decidir qual faz mais sentido pro seu uso?", priority: "alta", active: true },
  { match: "preço", mode: "contains", response: "O plano gratuito é R$ 0 e o Plano Pro começa em R$ 29,90/mês. O ideal é começar pelo gratuito e migrar para o Pro só quando o gratuito ficar apertado pra você.", priority: "alta", active: true },
  { match: "plano gratuito", mode: "contains", response: "No plano gratuito você já pode criar projetos, usar a IA, publicar em subdomínio Nexora e testar templates. É perfeito para conhecer a plataforma sem pagar nada.", priority: "alta", active: true },
  { match: "plano pro", mode: "contains", response: "O Plano Pro (a partir de R$ 29,90/mês) libera mais projetos, domínio próprio, IA avançada e recursos extras. Só recomendo migrar quando o gratuito realmente ficar apertado pro seu uso.", priority: "alta", active: true },
  { match: "vale a pena o pro", mode: "contains", response: "Vale a pena quando você já usa a Nexora com frequência e precisa de: domínio próprio, mais projetos, mais IA ou remoção de limites do gratuito. Se ainda está testando, continue no gratuito sem pressa.", priority: "media", active: true },
  { match: "reembolso", mode: "contains", response: "Se teve um problema com o Plano Pro, me conta rapidamente o motivo? Registro sua solicitação de reembolso para o time financeiro analisar de acordo com nossa política.", priority: "media", active: true },
  { match: "cancelar assinatura", mode: "contains", response: "Você pode cancelar o Plano Pro a qualquer momento nas configurações da sua conta, {nome}. O acesso permanece até o fim do ciclo já pago. Antes de cancelar, quer me contar o motivo? Posso te ajudar a resolver.", priority: "alta", active: true },

  // Sobre a Nexora
  { match: "o que é a nexora", mode: "contains", response: "A Nexora é uma plataforma tudo-em-um para criar sites, landing pages, e-commerces, blogs, portfólios e SaaS com IA. Você descreve o objetivo, a IA gera o projeto, você edita visualmente e publica com 1 clique.", priority: "alta", active: true },
  { match: "o que voces fazem", mode: "contains", response: "A Nexora cria e hospeda seu site, landing, loja ou SaaS com apoio de IA — do texto ao design, tudo em um só lugar. Quer que eu te mostre por onde começar?", priority: "media", active: true },
  { match: "para que serve", mode: "contains", response: "A Nexora serve para quem quer criar um site profissional (institucional, vendas, loja, portfólio, SaaS) sem depender de agência ou saber programar. Você usa a IA e o editor visual.", priority: "media", active: true },

  // Criação / builder
  { match: "como criar site", mode: "contains", response: "É simples, {nome}: entre no Dashboard, clique em \"Novo projeto\", descreva o site que quer (ex.: \"landing para meu curso de inglês\") e a IA monta a estrutura. Depois é só editar e publicar.", priority: "alta", active: true },
  { match: "criar projeto", mode: "contains", response: "Para criar um projeto: Dashboard → \"Novo projeto\" → descreva o objetivo em linguagem natural. A IA gera layout, textos e seções, e você refina no editor visual.", priority: "alta", active: true },
  { match: "ai builder", mode: "contains", response: "O AI Builder da Nexora monta sites completos a partir da sua descrição. Quanto mais detalhe você dá (público, tom, seções desejadas), melhor o resultado.", priority: "media", active: true },
  { match: "landing page", mode: "contains", response: "A Nexora gera landing pages otimizadas para conversão, com headline, prova social, oferta, FAQ e CTA. Tudo editável no visual.", priority: "media", active: true },
  { match: "loja virtual", mode: "contains", response: "Você pode criar uma loja/e-commerce direto na Nexora: catálogo, carrinho, checkout e integração com pagamentos. Quer que eu te oriente por onde começar?", priority: "media", active: true },
  { match: "portfolio", mode: "contains", response: "Para portfólios, a Nexora tem blocos prontos de galeria, cases, sobre e contato. A IA cria o rascunho e você personaliza com suas peças.", priority: "media", active: true },
  { match: "blog", mode: "contains", response: "Você pode criar um blog na Nexora com listagem de posts, categorias e SEO pronto. A IA ajuda a redigir os primeiros artigos.", priority: "baixa", active: true },

  // Publicação / domínio
  { match: "como publicar", mode: "contains", response: "Publicar é 1 clique: no editor, clique em \"Publicar\". Seu site vai ao ar no subdomínio Nexora. Domínio próprio (ex.: seusite.com.br) é recurso do Plano Pro.", priority: "alta", active: true },
  { match: "domínio próprio", mode: "contains", response: "Domínio próprio faz parte do Plano Pro. Você pode registrar um novo ou conectar um que já tem, seguindo os passos em Configurações → Domínios.", priority: "alta", active: true },
  { match: "conectar dominio", mode: "contains", response: "Para conectar seu domínio: Configurações → Domínios, adicione o domínio e aponte os DNS conforme as instruções. Propagação leva de minutos até 24h.", priority: "media", active: true },
  { match: "https", mode: "contains", response: "Todos os sites publicados na Nexora vêm com HTTPS/SSL automático, sem configuração manual e sem custo adicional.", priority: "baixa", active: true },

  // SEO / performance
  { match: "seo", mode: "contains", response: "A Nexora já entrega SEO técnico pronto: title, meta description, Open Graph, sitemap e HTTPS. Você só preenche os textos com boas palavras-chave e imagens com alt.", priority: "media", active: true },
  { match: "google", mode: "contains", response: "Seu site Nexora é indexável no Google. Após publicar, envie o link no Google Search Console para acelerar a indexação. O sitemap é gerado automaticamente.", priority: "media", active: true },
  { match: "velocidade", mode: "contains", response: "Os sites da Nexora são otimizados: imagens comprimidas, lazy loading e cache. Se sentir lentidão, verifique imagens muito grandes ou vídeos pesados.", priority: "baixa", active: true },

  // Créditos / IA
  { match: "créditos", mode: "contains", response: "Os créditos são usados pelas ações de IA (gerar site, textos, criativos, imagens). O gratuito tem cota mensal; o Plano Pro amplia bastante essa cota.", priority: "media", active: true },
  { match: "acabaram meus créditos", mode: "contains", response: "Sem problema, {nome}. Você pode: 1) esperar o ciclo mensal renovar, 2) migrar para o Plano Pro (mais créditos), ou 3) continuar editando o site manualmente (isso não consome crédito).", priority: "alta", active: true },
  { match: "como funciona a ia", mode: "contains", response: "A IA da Nexora entende o objetivo do seu projeto e cria textos, seções, imagens e criativos alinhados ao seu público. Quanto mais contexto você dá, melhor o resultado.", priority: "media", active: true },

  // Pagamentos / integrações
  { match: "meios de pagamento", mode: "contains", response: "A Nexora integra com os principais gateways (Mercado Pago, Stripe, Hotmart, Kiwify, Eduzz, Monetizze). Conecta em Configurações → Integrações e o checkout roda no seu site.", priority: "media", active: true },
  { match: "integração", mode: "contains", response: "Em Configurações → Integrações você conecta pagamentos, e-mail, analytics, WhatsApp e outros serviços. Se me disser qual, te oriento o caminho exato.", priority: "media", active: true },
  { match: "whatsapp", mode: "contains", response: "Você pode adicionar um botão do WhatsApp em qualquer página e, no Plano Pro, integrar notificações via WhatsApp para leads e pedidos.", priority: "media", active: true },
  { match: "analytics", mode: "contains", response: "A Nexora integra com Google Analytics e Meta Pixel. Basta colar o ID em Configurações → Analytics do projeto para começar a medir tráfego e conversões.", priority: "baixa", active: true },

  // Segurança / conta
  { match: "segurança", mode: "contains", response: "Seus dados na Nexora ficam protegidos por HTTPS, autenticação segura e políticas de acesso por linha (RLS) no banco. Nunca compartilhamos dados com terceiros.", priority: "baixa", active: true },
  { match: "backup", mode: "contains", response: "A Nexora mantém histórico das versões do seu projeto. Se algo der errado, você pode restaurar uma versão anterior direto do editor.", priority: "baixa", active: true },
  { match: "esqueci a senha", mode: "contains", response: "Sem problema, {nome}. Na tela de login clique em \"Esqueci minha senha\" — você recebe um e-mail com o link para redefinir.", priority: "alta", active: true },
  { match: "excluir conta", mode: "contains", response: "Você pode solicitar a exclusão em Configurações → Conta. Antes de confirmar, se for algo pontual, posso te ajudar a resolver sem perder seu trabalho.", priority: "alta", active: true },
  { match: "trocar email", mode: "contains", response: "Para trocar o e-mail da conta, vá em Configurações → Perfil e edite o campo de e-mail. Você recebe uma confirmação no novo endereço.", priority: "baixa", active: true },

  // Bugs / erros
  { match: "não está funcionando", mode: "contains", response: "Vamos resolver, {nome}. Me diga: em qual tela aconteceu, o que você tentou fazer e se apareceu alguma mensagem de erro? Com esses detalhes eu te oriento em segundos.", priority: "alta", active: true },
  { match: "está com erro", mode: "contains", response: "Me conta o erro exato (mensagem ou print), a tela e o que estava fazendo, {nome}. Assim te oriento com precisão ou encaminho para o time técnico se for algo de plataforma.", priority: "alta", active: true },
  { match: "bug", mode: "contains", response: "Obrigado por reportar, {nome}. Preciso do passo a passo do que aconteceu, a tela e print/mensagem de erro. Com isso o time investiga rápido.", priority: "media", active: true },
  { match: "site fora do ar", mode: "contains", response: "Vamos verificar juntos, {nome}. Confirma: é domínio próprio ou subdomínio Nexora? Quando funcionou pela última vez? Se for domínio próprio, pode ser DNS — te oriento a checar.", priority: "alta", active: true },
  { match: "lento", mode: "contains", response: "Se o site está lento, geralmente é imagem/vídeo pesado. Comprima as imagens antes de subir e evite vídeos autoplay muito grandes. Se persistir, me manda o link que investigo.", priority: "baixa", active: true },

  // Comercial suave
  { match: "por que escolher a nexora", mode: "contains", response: "Porque você cria site, loja ou SaaS em minutos, com IA que entende o seu negócio, editor visual simples e publicação em 1 clique. Sem depender de agência ou saber programar.", priority: "baixa", active: true },
  { match: "comparar", mode: "contains", response: "A Nexora reúne criação com IA, editor visual, hospedagem, domínio, SEO e integrações em um só lugar. Me diz com o que está comparando que eu te ajudo a pesar prós e contras.", priority: "baixa", active: true },

  // Saudações / encerramento
  { match: "obrigado", mode: "contains", response: "Eu que agradeço, {nome}! Fico feliz em ter ajudado. Se precisar de mais alguma coisa, é só chamar por aqui. 💙", priority: "baixa", active: true },
  { match: "tchau", mode: "contains", response: "Até logo, {nome}! Foi um prazer conversar. Estarei por aqui sempre que precisar. ✨", priority: "baixa", active: true },
  { match: "bom dia", mode: "starts", response: "Bom dia, {nome}! ☀️ Como posso ajudar você hoje na Nexora?", priority: "media", active: true },
  { match: "boa tarde", mode: "starts", response: "Boa tarde, {nome}! Em que posso ajudar você hoje?", priority: "media", active: true },
  { match: "boa noite", mode: "starts", response: "Boa noite, {nome}! Como posso ajudar?", priority: "media", active: true },
];

