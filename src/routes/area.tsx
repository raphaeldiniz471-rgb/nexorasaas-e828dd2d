import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Sparkles, LogOut, BookOpen, ExternalLink, Loader2,
  Brain, Wand2, Palette, Layers, Zap, Database, CreditCard, Globe, Briefcase,
  Library, ShieldCheck, Youtube,
  Search, Megaphone, Bot, BarChart3, Users, Lock, Rocket, GitBranch, Mail, Crown,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/area")({
  component: AreaAluno,
  head: () => ({
    meta: [
      { title: "Área do Aluno · Criador de Sites com IA" },
      { name: "robots", content: "noindex" },
    ],
  }),
});

type Part = { title: string; body: string };
type Module = {
  n: string;
  icon: typeof Sparkles;
  title: string;
  desc: string;
  duration: string;
  parts: Part[];
};

const modules: Module[] = [
  {
    n: "01", icon: Sparkles, title: "Fundamentos da Nova Era",
    desc: "Do zero absoluto: o que é um site, como a internet funciona e como a IA muda tudo.",
    lessons: 5,
    parts: [
      { title: "1. O que é um site, na prática", body: "Um site é um conjunto de páginas que ficam guardadas em um computador ligado 24h (servidor). Quando alguém digita o endereço, esse computador envia as páginas para o navegador. Só isso." },
      { title: "2. Os 3 tipos que você precisa conhecer", body: "Institucional (apresenta uma marca), Landing Page (vende UM produto) e SaaS (sistema com login, ex: Netflix). Comece sempre pelo mais simples." },
      { title: "3. Domínio e hospedagem em 1 minuto", body: "Domínio é o nome (seusite.com) — você aluga por ano. Hospedagem é onde o site mora. Hoje plataformas como Lovable já incluem hospedagem grátis." },
      { title: "4. O que a IA faz por você", body: "Escreve o código, cria o design, gera os textos e até conecta banco de dados. Você só precisa descrever o que quer em português claro." },
      { title: "5. Seu primeiro passo hoje", body: "Escolha 1 ideia simples (ex: site da sua pizzaria). Anote: nome, o que vende, cor preferida e 1 frase de impacto. Esse será seu primeiro prompt." },
    ],
  },
  {
    n: "02", icon: Brain, title: "As Melhores IAs para Criar Sites",
    desc: "Entenda qual ferramenta usar para cada tipo de projeto.",
    lessons: 5,
    parts: [
      { title: "1. Lovable — a mais completa", body: "Cria site + banco de dados + login + pagamentos. Ideal para quem quer um projeto de verdade no ar. É a que vamos usar no curso." },
      { title: "2. v0 e Bolt — protótipo rápido", body: "Boas para gerar uma tela bonita em segundos. Use quando quiser testar um visual antes de construir o projeto real." },
      { title: "3. Framer AI — sites de marketing", body: "Excelente para landing pages com animação. Foco em design, não em sistema." },
      { title: "4. Cursor — refinar código", body: "Para quando você já tem o projeto e quer ajustes finos. Mais avançado, pode pular no início." },
      { title: "5. Como escolher sem travar", body: "Regra simples: site comum ou SaaS → Lovable. Landing super visual → Framer. Teste de ideia em 5 min → v0 ou Bolt." },
    ],
  },
  {
    n: "03", icon: Wand2, title: "Prompts que Funcionam",
    desc: "A forma certa de pedir para a IA entregar resultado profissional.",
    lessons: 5,
    parts: [
      { title: "1. Por que prompts curtos falham", body: "“Faz um site bonito” é vago. A IA precisa de contexto. Quanto mais claro o pedido, melhor o resultado — sempre." },
      { title: "2. A fórmula dos 4 blocos", body: "1) O que é o projeto. 2) Para quem é. 3) Qual o objetivo (vender, captar lead, informar). 4) Estilo visual (ex: moderno, minimalista, escuro)." },
      { title: "3. Exemplo prático", body: "“Crie uma landing page para um curso de inglês online, voltada para adultos 30+, com objetivo de captar e-mail, estilo Apple, cores branco e azul.” Esse prompt já vale ouro." },
      { title: "4. Como pedir ajustes", body: "Não recomece do zero. Use comandos cirúrgicos: “troque a cor do botão para verde”, “deixe o título maior”, “remova essa seção”." },
      { title: "5. Erros comuns de iniciante", body: "Pedir 10 coisas de uma vez, não dizer o público, não dar referência visual. Faça por partes — vai mais rápido e fica melhor." },
    ],
  },
  {
    n: "04", icon: Palette, title: "Design Bonito Sem Ser Designer",
    desc: "Regras simples para qualquer site parecer profissional.",
    lessons: 5,
    parts: [
      { title: "1. Menos é mais", body: "Use no máximo 2 cores principais + preto e branco. 1 fonte para títulos e 1 para textos. Espaço em branco é seu amigo." },
      { title: "2. Hierarquia visual", body: "O que é mais importante deve ser MAIOR e mais destacado. Olhe seu site apertando os olhos: o título principal salta? Se sim, está certo." },
      { title: "3. Cores que combinam sempre", body: "Fundo claro + texto escuro (ou vice-versa) + 1 cor de destaque para botões. Evite usar 5 cores diferentes na mesma página." },
      { title: "4. Tipografia simples", body: "Fontes seguras: Inter, Manrope, Plus Jakarta Sans. Evite Comic Sans e fontes muito decorativas. Tamanho mínimo de texto: 16px." },
      { title: "5. Inspiração de qualidade", body: "Olhe sites da Apple, Linear, Stripe, Notion. Salve prints. Quando for criar, mostre essas referências para a IA: “quero algo no estilo da Linear”." },
    ],
  },
  {
    n: "05", icon: Layers, title: "Landing Page que Vende",
    desc: "A estrutura que converte visitante em cliente.",
    lessons: 5,
    parts: [
      { title: "1. A ordem das seções", body: "Topo (promessa) → Benefícios → Prova social → Como funciona → Oferta → CTA final. Nessa ordem. Sempre." },
      { title: "2. O título que prende", body: "Diga o resultado, não o produto. Errado: “Curso de inglês”. Certo: “Fale inglês em 6 meses sem decorar regras”." },
      { title: "3. Benefícios > Características", body: "Em vez de “100h de aulas”, escreva “Aprende no seu ritmo, em casa”. Foque no que a pessoa GANHA." },
      { title: "4. Prova social vence dúvida", body: "Depoimentos com foto e nome, número de alunos, logos de empresas. Sem isso, o visitante não confia." },
      { title: "5. CTA claro e único", body: "1 ação por página. Botão grande, cor contrastante, texto direto: “Quero começar agora”. Nunca “Saiba mais”." },
    ],
  },
  {
    n: "06", icon: Zap, title: "Animações sem Exagero",
    desc: "Movimento que valoriza — não que atrapalha.",
    lessons: 4,
    parts: [
      { title: "1. Quando animar", body: "Animação serve para guiar o olho ou dar feedback. Se não tiver função, não use. Site sério não pisca." },
      { title: "2. Fade in ao rolar", body: "O efeito mais usado: elementos aparecem suavemente quando entram na tela. Deixa tudo mais elegante sem esforço." },
      { title: "3. Hover nos botões", body: "Ao passar o mouse, o botão muda levemente (cor, sombra ou tamanho). Mostra que é clicável." },
      { title: "4. Velocidade certa", body: "Entre 200ms e 400ms. Mais rápido parece bug, mais lento cansa. Peça para a IA: “animações suaves e rápidas, estilo Apple”." },
    ],
  },
  {
    n: "07", icon: Database, title: "Login, Banco de Dados e Backend",
    desc: "O que faz seu site virar um sistema de verdade.",
    lessons: 5,
    parts: [
      { title: "1. Para que serve um banco de dados", body: "Para guardar informações: cadastros, pedidos, mensagens, etc. É uma planilha gigante e organizada que o site consulta." },
      { title: "2. Login do usuário", body: "Permite que cada pessoa tenha sua conta com dados próprios. No Lovable é 1 clique: e-mail/senha + Google já vêm prontos." },
      { title: "3. Tabelas, em linguagem humana", body: "Cada tipo de informação é uma tabela. Ex: tabela “clientes” com colunas nome, e-mail, telefone. Cada cadastro novo é uma linha." },
      { title: "4. Segurança básica (RLS)", body: "Regra de ouro: cada usuário só vê os próprios dados. O Lovable configura isso automaticamente — só não desligue." },
      { title: "5. Quando você precisa disso", body: "Sites institucionais e landing pages NÃO precisam. SaaS, app de agendamento, área de membros, e-commerce — todos precisam." },
    ],
  },
  {
    n: "08", icon: CreditCard, title: "Cobrar e Receber Online",
    desc: "Como aceitar pagamentos sem dor de cabeça.",
    lessons: 4,
    parts: [
      { title: "1. Os 3 modelos mais usados", body: "Pagamento único (compra um produto), Assinatura (paga todo mês) e Freemium (grátis com plano pago opcional). Escolha 1 e foque." },
      { title: "2. Stripe em poucas palavras", body: "Plataforma que processa cartão e Pix. Você cria conta, cadastra seus produtos e o Lovable conecta tudo. Recebe na sua conta bancária." },
      { title: "3. Como funciona o checkout", body: "Cliente clica em “comprar” → vai para uma página segura do Stripe → paga → volta para seu site liberado. Você não precisa programar nada disso." },
      { title: "4. Métricas que importam", body: "MRR (quanto você recebe por mês), Churn (quem cancela) e LTV (quanto cada cliente paga ao longo do tempo). Só isso por enquanto." },
    ],
  },
  {
    n: "09", icon: Globe, title: "Publicar com Domínio Próprio",
    desc: "Coloque seu site no ar com seu endereço .com.",
    lessons: 4,
    parts: [
      { title: "1. Onde comprar domínio", body: "Registro.br (.com.br) ou Namecheap/GoDaddy (.com). Custa entre R$40 e R$80 por ano. Escolha um nome curto, fácil de lembrar." },
      { title: "2. Conectar ao Lovable", body: "Dentro do projeto, clique em Publish → Custom Domain → cole seu domínio → siga as instruções de DNS. SSL (cadeado verde) vem automático." },
      { title: "3. Deixar o site rápido", body: "Use imagens leves (formato WebP, abaixo de 300kb). Não coloque vídeo pesado autoplay. Site rápido = mais vendas." },
      { title: "4. SEO básico para aparecer no Google", body: "Coloque título único em cada página, descrição de até 160 caracteres e texto com as palavras que seu cliente busca. O resto vem com o tempo." },
    ],
  },
  {
    n: "10", icon: Briefcase, title: "Viver de Criar Sites",
    desc: "Como conseguir clientes e cobrar o valor certo.",
    lessons: 5,
    parts: [
      { title: "1. Monte seu portfólio rapidinho", body: "Crie 3 sites fictícios (pizzaria, dentista, personal). Publique. Use como vitrine. Não espere cliente para ter portfólio." },
      { title: "2. Quanto cobrar no início", body: "Landing page simples: R$800 a R$2.500. Site institucional: R$2.000 a R$6.000. SaaS pequeno: a partir de R$5.000. Nunca cobre menos de R$500." },
      { title: "3. Como achar o primeiro cliente", body: "Comece pelo seu círculo: poste no Instagram, WhatsApp e LinkedIn que você cria sites com IA. Ofereça o primeiro com desconto em troca de depoimento." },
      { title: "4. Fechamento sem enrolação", body: "Briefing curto (10 perguntas), proposta de 1 página, 50% antes + 50% na entrega. Use contrato simples — modelos prontos existem grátis." },
      { title: "5. Renda recorrente", body: "Cobre manutenção mensal (R$100–R$300 por site). 20 clientes = R$4.000/mês fixo. Esse é o segredo de quem vive bem da área." },
    ],
  },
  {
    n: "11", icon: Search, title: "SEO na Era da IA",
    desc: "Apareça no Google sem virar especialista técnico.",
    lessons: 5,
    parts: [
      { title: "1. Como o Google decide quem aparece", body: "Ele lê seu site, entende o assunto e mostra para quem busca aquilo. Quanto mais clara a página, mais ele entende. Não tem mistério." },
      { title: "2. Palavra-chave em linguagem humana", body: "É a frase que seu cliente digita. Ex: “pizzaria delivery em Sorocaba”. Use essa frase no título, no primeiro parágrafo e no endereço da página." },
      { title: "3. Título e descrição que dão clique", body: "Título até 60 caracteres com a palavra-chave. Descrição até 160 caracteres explicando o ganho. Isso é o que aparece no Google." },
      { title: "4. Conteúdo que ranqueia", body: "Responda perguntas reais do seu público. 1 página = 1 assunto. Texto escaneável: títulos, listas, parágrafos curtos." },
      { title: "5. SEO local em 5 minutos", body: "Cadastre no Google Meu Negócio, peça avaliações de clientes, coloque endereço e telefone no rodapé. Para serviço local, isso vale mais que site bonito." },
    ],
  },
  {
    n: "12", icon: Megaphone, title: "Tráfego Pago Sem Queimar Dinheiro",
    desc: "Primeiros anúncios no Meta e Google sem perder R$ 1.000 aprendendo.",
    lessons: 5,
    parts: [
      { title: "1. Orgânico x Pago — quando usar cada um", body: "Orgânico demora e é grátis. Pago é rápido e custa. Comece com R$20/dia no pago para validar a oferta. Orgânico você constrói em paralelo." },
      { title: "2. Estrutura de campanha no Meta", body: "1 campanha → 1 conjunto → 3 anúncios diferentes. Deixe a IA do Meta otimizar. Não mexa nos primeiros 4 dias — ela está aprendendo." },
      { title: "3. Criativo é 80% do resultado", body: "Vídeo curto (15-30s) mostrando a dor + solução + prova. Texto na imagem grande. Primeiros 3 segundos decidem tudo." },
      { title: "4. Pixel e rastreamento", body: "Instale o Pixel do Meta e a tag do Google Ads no seu site. Sem isso, você anuncia no escuro. No Lovable é 1 cole-e-cole." },
      { title: "5. Métrica que importa", body: "CPL (custo por lead) e CPA (custo por venda). Se a venda paga 3x o CPA, escale. Se não, ajuste oferta — não anúncio." },
    ],
  },
  {
    n: "13", icon: Bot, title: "Atendimento com IA no WhatsApp",
    desc: "Robô que vende, agenda e responde 24h por você.",
    lessons: 4,
    parts: [
      { title: "1. O que um bom bot resolve", body: "Dúvidas frequentes, agendamento e qualificação de lead. Não tente vender produto complexo só com bot — use para filtrar e passar o quente para humano." },
      { title: "2. Ferramentas que funcionam", body: "Manychat, ChatGuru e n8n + API oficial do WhatsApp. Para começar, Manychat resolve. Custa pouco e tem interface visual." },
      { title: "3. Fluxo de conversa simples", body: "Saudação → 3 opções (comprar, dúvida, falar com atendente) → resposta. Não force menu de 10 itens. Quanto mais curto, mais converte." },
      { title: "4. Conectar com IA generativa", body: "Plugue OpenAI no fluxo para respostas livres. Dê instruções claras (“responda como atendente da loja X”). Sempre tenha botão “falar com humano”." },
    ],
  },
  {
    n: "14", icon: Mail, title: "E-mail Marketing que Ainda Vende Muito",
    desc: "A ferramenta mais barata e poderosa que quase ninguém usa direito.",
    lessons: 4,
    parts: [
      { title: "1. Por que e-mail ainda funciona em 2026", body: "É o único canal que você é DONO da lista. Instagram pode bloquear, anúncio pode encarecer — sua lista é sua." },
      { title: "2. Como capturar e-mails de verdade", body: "Ofereça algo de valor (PDF, mini-curso, desconto) em troca. Formulário curto: só nome + e-mail. Quanto mais campos, menos cadastros." },
      { title: "3. Sequência de boas-vindas", body: "5 e-mails automáticos: 1) entrega da isca, 2) sua história, 3) caso de sucesso, 4) conteúdo útil, 5) oferta. Manda 1 por dia." },
      { title: "4. Ferramentas práticas", body: "Mailchimp (grátis até 500), Brevo (mais barato escalando), Resend (para devs). Comece simples, troque depois." },
    ],
  },
  {
    n: "15", icon: BarChart3, title: "Analytics — Saiba o que Está Funcionando",
    desc: "Decisões com dados, sem virar analista.",
    lessons: 4,
    parts: [
      { title: "1. Instalar o Google Analytics 4", body: "Cole o código no seu site (no Lovable é 1 campo). Pronto. Em 24h você vê visitantes, origem e páginas mais vistas." },
      { title: "2. 4 números para olhar toda semana", body: "Visitantes únicos, taxa de conversão, páginas por sessão e fonte de tráfego. Ignore o resto no início." },
      { title: "3. Mapa de calor com Hotjar/Clarity", body: "Microsoft Clarity é grátis. Mostra onde as pessoas clicam, até onde rolam e gravações reais de navegação. Insight de ouro." },
      { title: "4. Tomar decisão com dado", body: "Se 80% saem na seção X, conserte ela. Se botão Y nunca é clicado, mude o texto. Não palpite — teste." },
    ],
  },
  {
    n: "16", icon: Users, title: "Área de Membros e Cursos Online",
    desc: "Hospede seu próprio infoproduto sem depender de plataforma cara.",
    lessons: 4,
    parts: [
      { title: "1. Plataforma própria x Hotmart/Kiwify", body: "Plataforma pronta cobra 10-20% por venda. Sua própria (criada com Lovable) cobra R$0. Para quem vende muito, vale construir." },
      { title: "2. Estrutura mínima de área de membros", body: "Login → dashboard com módulos → player de vídeo → controle de progresso → certificado. Lovable + Supabase entrega tudo isso." },
      { title: "3. Onde hospedar vídeos", body: "Não use YouTube (some seu controle). Use Bunny Stream, Mux ou Vimeo Pro. Player privado, qualidade adaptativa, custo baixo." },
      { title: "4. Liberar acesso por compra", body: "Stripe ou Hotmart faz a venda → webhook avisa seu site → site libera o usuário. Tudo automático, sem você apertar botão." },
    ],
  },
  {
    n: "17", icon: Lock, title: "Segurança e LGPD na Prática",
    desc: "Proteja seu site, seus clientes e o seu CNPJ.",
    lessons: 4,
    parts: [
      { title: "1. Os 3 ataques mais comuns", body: "Senha fraca, formulário sem proteção e plugin desatualizado. 90% dos problemas vêm daí. Resolva isso e está acima da média." },
      { title: "2. HTTPS, backup e 2FA", body: "Cadeado verde (vem grátis no Lovable), backup automático do banco e autenticação em 2 fatores na sua conta. Esse é o kit básico." },
      { title: "3. LGPD em 4 frases", body: "Avise que coleta dados, peça consentimento, permita exclusão e tenha política de privacidade. Modelo pronto na internet — adapte." },
      { title: "4. Política de privacidade simples", body: "Diga: o que coleta, para que usa, com quem compartilha e como apagar. Coloque link no rodapé de toda página." },
    ],
  },
  {
    n: "18", icon: GitBranch, title: "Versionamento e Trabalho em Equipe",
    desc: "Como evoluir um projeto sem quebrar tudo.",
    lessons: 4,
    parts: [
      { title: "1. Por que versionar importa", body: "Cada mudança vira um “save”. Se algo quebrar, você volta em 1 clique. No Lovable já tem histórico automático — use sempre." },
      { title: "2. GitHub em linguagem humana", body: "É a “nuvem de código”. Cada projeto fica salvo lá com todas as versões. Permite voltar, comparar e trabalhar em time." },
      { title: "3. Branches sem medo", body: "Branch = cópia paralela para testar. Se der certo, junta no projeto principal (merge). Se der errado, joga fora. Zero risco." },
      { title: "4. Trabalhar com outra pessoa", body: "Convide pelo GitHub, cada um mexe na própria branch, revisa antes de juntar. Funciona com 2 ou 20 pessoas." },
    ],
  },
  {
    n: "19", icon: Rocket, title: "Performance e Escala",
    desc: "Site rápido para 10 visitantes ou 10 mil — mesma experiência.",
    lessons: 4,
    parts: [
      { title: "1. O que deixa site lento", body: "Imagem grande, vídeo pesado, fonte exótica e muito script. Resolva esses 4 e seu site voa." },
      { title: "2. Otimizar imagens em 1 minuto", body: "Use WebP, máximo 1600px de largura, abaixo de 300kb. Ferramenta grátis: squoosh.app. Faça isso ANTES de subir." },
      { title: "3. CDN e cache — sem assustar", body: "CDN serve seu site do servidor mais próximo do visitante. Cache guarda páginas prontas. Lovable já entrega tudo isso por padrão." },
      { title: "4. Quando se preocupar com escala", body: "Abaixo de 10 mil visitantes/mês: relaxe. Acima: monitore tempo de resposta do banco. Indexe colunas usadas em busca. Resolve 95% dos casos." },
    ],
  },
  {
    n: "20", icon: Crown, title: "Construindo uma Marca de Verdade",
    desc: "O que separa um freelancer de uma autoridade que dita preço.",
    lessons: 5,
    parts: [
      { title: "1. Posicionamento em 1 frase", body: "“Eu ajudo [público] a [resultado] através de [método].” Ex: “Ajudo dentistas a lotar a agenda criando sites com IA.” Pronto." },
      { title: "2. Conteúdo que constrói autoridade", body: "Poste 3x por semana mostrando bastidor, antes/depois de clientes e ensinando algo. Em 6 meses você é referência local." },
      { title: "3. Preço por valor, não por hora", body: "Cobre pelo resultado que entrega. Um site que gera R$50k/mês para o cliente vale muito mais que R$2k. Aprenda a precificar assim." },
      { title: "4. Sistema de indicação", body: "Cliente feliz indica. Crie um programa: indicou e fechou? Ganha 10% ou um mês grátis. Custa pouco e escala sem ads." },
      { title: "5. Próximos 12 meses", body: "Mês 1-3: portfólio + 3 clientes. Mês 4-6: subir preço, montar processo. Mês 7-9: contratar ajuda. Mês 10-12: virar empresa." },
    ],
  },
];

type Lesson = { moduleNumber: string; title: string; parts: Part[] } | null;
type ComplementaryVideo = { id: string; title: string; url: string; duration: string | null; language: string; has_subtitles_pt: boolean; description: string | null; topic: string | null };

const projects = [
  { url: "https://secar20dia.lovable.app/", title: "Secar 20 Dias", desc: "Landing premium de emagrecimento com foco em conversão.", tag: "Landing Page" },
  { url: "https://receitassaudave.lovable.app/", title: "Receitas Saudáveis", desc: "Site editorial moderno de receitas.", tag: "Editorial" },
  { url: "https://sonotranquil.lovable.app/", title: "Sono Tranquilo", desc: "Landing estratégica para produto digital.", tag: "Produto Digital" },
  { url: "https://aldeiaviking.lovable.app/", title: "Aldeia Viking", desc: "Restaurante temático com experiência imersiva.", tag: "Experiência" },
];

function AreaAluno() {
  const navigate = useNavigate();
  const [user, setUser] = useState<{ email: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [lesson, setLesson] = useState<Lesson>(null);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      if (!session) {
        navigate({ to: "/auth" });
      } else {
        setUser({
          email: session.user.email ?? "",
          name: (session.user.user_metadata?.full_name as string) ?? (session.user.user_metadata?.name as string) ?? session.user.email?.split("@")[0] ?? "Aluno",
        });
        setLoading(false);
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) navigate({ to: "/auth" });
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("Você saiu da sua conta");
    navigate({ to: "/" });
  };

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  return (
    <main className="relative min-h-screen bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 bg-grid opacity-[0.04]" />
      <div className="pointer-events-none fixed top-0 left-1/2 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-violet-600/10 blur-[140px]" />

      {/* Top bar */}
      <header className="relative z-10 border-b border-white/5 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-sky-400 text-black">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="hidden sm:inline">Área do Aluno</span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/central" className="hidden md:inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs hover:bg-white/[0.05]">
              <Library className="h-3.5 w-3.5" /> Central
            </Link>
            <Link to="/admin" className="hidden md:inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs hover:bg-white/[0.05]">
              <ShieldCheck className="h-3.5 w-3.5" /> Admin
            </Link>
            <div className="hidden text-right sm:block">
              <div className="text-xs font-medium">{user?.name}</div>
              <div className="text-[10px] text-muted-foreground">{user?.email}</div>
            </div>
            <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-sky-400 text-sm font-semibold text-black">
              {user?.name?.[0]?.toUpperCase() ?? "A"}
            </div>
            <Button size="sm" variant="outline" onClick={handleLogout} className="border-white/10 bg-white/[0.02]">
              <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto max-w-7xl px-6 py-10">
        {/* Welcome */}
        <div className="card-premium rounded-3xl p-6 md:p-10">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Bem-vindo</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            Olá, <span className="text-gradient">{user?.name}</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm text-muted-foreground">
            Conteúdo direto ao ponto, escrito para iniciantes. Leia, aplique, evolua.
          </p>
          <div className="mt-6 grid grid-cols-3 gap-4">
            <Stat label="Progresso" value="14%" />
            <Stat label="Módulos" value="20" />
            <Stat label="Projetos" value="4" />
          </div>
          <Link
            to="/gerador"
            className="group mt-6 flex items-center justify-between gap-4 rounded-2xl border border-violet-400/30 bg-gradient-to-r from-violet-500/10 to-sky-400/10 p-5 transition hover:border-violet-400/60"
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-violet-300">
                <Sparkles className="h-3.5 w-3.5" /> Novo
              </div>
              <div className="mt-1.5 text-base font-semibold">Gerador de Sites com IA</div>
              <div className="text-xs text-muted-foreground">Descreva sua ideia e receba um site premium em segundos.</div>
            </div>
            <span className="rounded-full bg-gradient-to-r from-violet-500 to-sky-400 px-4 py-2 text-xs font-semibold text-black transition group-hover:opacity-90">
              Abrir
            </span>
          </Link>
        </div>

        <Tabs defaultValue="modulos" className="mt-10">
          <TabsList className="bg-white/[0.03] border border-white/5">
            <TabsTrigger value="modulos">Módulos</TabsTrigger>
            <TabsTrigger value="projetos">Projetos & Templates</TabsTrigger>
          </TabsList>

          <TabsContent value="modulos" className="mt-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {modules.map((m) => (
                <div key={m.n} className="card-premium group rounded-2xl p-6 transition hover:-translate-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-muted-foreground">{m.n}</span>
                    <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] text-emerald-300">Liberado</span>
                  </div>
                  <m.icon className="mt-4 h-5 w-5 text-violet-300" />
                  <h3 className="mt-3 text-base font-semibold tracking-tight">{m.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{m.desc}</p>
                  <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{m.parts.length} partes</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setLesson({ moduleNumber: m.n, title: m.title, parts: m.parts })}
                      className="h-7 px-2 text-xs hover:bg-white/[0.05]"
                    >
                      <BookOpen className="h-3 w-3" /> Ler módulo
                    </Button>
                  </div>

                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="projetos" className="mt-6">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {projects.map((p) => (
                <div key={p.url} className="card-premium group overflow-hidden rounded-3xl p-3 transition hover:-translate-y-1 hover:glow-sm">
                  <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-black">
                    <div className="flex items-center gap-1.5 border-b border-white/5 bg-white/[0.02] px-4 py-2.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-red-400/70" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                      <span className="ml-3 truncate text-[11px] text-muted-foreground">{p.url.replace("https://", "")}</span>
                    </div>
                    <div className="relative h-60 overflow-hidden bg-gradient-to-br from-zinc-900 to-black">
                      <iframe src={p.url} title={p.title} loading="lazy" className="pointer-events-none absolute left-0 top-0 origin-top-left scale-[0.55]" style={{ width: "182%", height: "182%" }} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4 p-5">
                    <div>
                      <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">{p.tag}</span>
                      <h3 className="mt-2 text-lg font-semibold tracking-tight">{p.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{p.desc}</p>
                    </div>
                    <a href={p.url} target="_blank" rel="noreferrer" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.03] transition group-hover:bg-gradient-to-br group-hover:from-violet-500 group-hover:to-sky-400 group-hover:text-black">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!lesson} onOpenChange={(o) => !o && setLesson(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto border-white/10 bg-zinc-950 p-0">
          <DialogHeader className="px-6 pt-6">
            <DialogTitle>{lesson?.title}</DialogTitle>
            <DialogDescription>Guia prático · leitura de 5 minutos</DialogDescription>
          </DialogHeader>
          {lesson && (
            <div className="space-y-4 px-6 py-6">
              {lesson.parts.map((p) => (
                <div key={p.title} className="rounded-2xl border border-white/5 bg-white/[0.02] p-5">
                  <h5 className="text-sm font-semibold tracking-tight text-foreground">{p.title}</h5>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
                </div>
              ))}
              <LessonVideos moduleNumber={lesson.moduleNumber} />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}

function LessonVideos({ moduleNumber }: { moduleNumber: string }) {
  const [videos, setVideos] = useState<ComplementaryVideo[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      const num = parseInt(moduleNumber, 10);
      const { data: mods } = await supabase.from("modules").select("id").eq("number", num).limit(1);
      const modId = mods?.[0]?.id;
      if (!modId) { setVideos([]); setLoading(false); return; }
      const { data } = await supabase.from("complementary_videos").select("*").eq("module_id", modId).order("position");
      setVideos((data ?? []) as ComplementaryVideo[]);
      setLoading(false);
    })();
  }, [moduleNumber]);
  return (
    <div className="rounded-2xl border border-violet-400/20 bg-violet-500/[0.04] p-5">
      <div className="flex items-center gap-2">
        <Youtube className="h-4 w-4 text-violet-300" />
        <h5 className="text-sm font-semibold">Vídeos Complementares do Módulo</h5>
      </div>
      {loading ? (
        <p className="mt-3 text-xs text-muted-foreground">Carregando...</p>
      ) : videos.length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">Nenhum vídeo cadastrado ainda para este módulo.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {videos.map((v) => (
            <a key={v.id} href={v.url} target="_blank" rel="noreferrer" className="block rounded-xl border border-white/5 bg-black/30 p-4 transition hover:border-violet-400/40">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{v.title}</div>
                  {v.topic && <div className="mt-0.5 text-[11px] text-violet-300">{v.topic}</div>}
                  {v.description && <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{v.description}</p>}
                </div>
                <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                {v.duration && <span>{v.duration}</span>}
                <span>{v.language === "pt" ? "Português" : "Inglês"}{v.has_subtitles_pt && v.language !== "pt" ? " · Leg PT" : ""}</span>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/5 bg-white/[0.02] px-4 py-4">
      <div className="text-xl font-semibold text-gradient sm:text-2xl">{value}</div>
      <div className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
}
