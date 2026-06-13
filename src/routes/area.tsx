import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Sparkles,
  LogOut,
  BookOpen,
  ExternalLink,
  Loader2,
  Brain,
  Wand2,
  Palette,
  Layers,
  Zap,
  Database,
  CreditCard,
  Globe,
  Briefcase,
  Library,
  ShieldCheck,
  Youtube,
  Search,
  Megaphone,
  Bot,
  BarChart3,
  Users,
  Lock,
  Rocket,
  GitBranch,
  Mail,
  Crown,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/area")({
  component: AreaAluno,
  head: () => ({
    meta: [{ title: "Nexora Academy — Cursos e Formação" }, { name: "robots", content: "noindex" }],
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
    n: "01",
    icon: Wand2,
    title: "IA para Imagens e Vídeos",
    duration: "3h",
    desc: "Domine ChatGPT, Midjourney, Flux, Runway, Kling e gere visuais profissionais.",
    parts: [
      {
        title: "1. Introdução à IA generativa",
        body: "O que é IA, como funciona um modelo de imagem/vídeo e por que ela mudou o jogo da produção visual em 2024-2026.",
      },
      {
        title: "2. ChatGPT como cérebro criativo",
        body: "Use o ChatGPT para escrever prompts visuais, gerar variações e descrever cenas com precisão antes de mandar para outras IAs.",
      },
      {
        title: "3. Midjourney na prática",
        body: "Sintaxe, parâmetros (--ar, --s, --v), referências de estilo e como obter imagens consistentes para marcas.",
      },
      {
        title: "4. Flux e Ideogram",
        body: "Flux para fotorrealismo, Ideogram para imagens com texto legível (banners, anúncios, capas). Quando usar cada um.",
      },
      {
        title: "5. Runway, Kling, Hailuo e Pika",
        body: "As 4 melhores IAs de vídeo do mercado. Texto→vídeo, imagem→vídeo, motion control e geração de cenas para marketing.",
      },
      {
        title: "6. Engenharia de prompts visuais",
        body: "Fórmula: sujeito + ação + cenário + estilo + iluminação + câmera. Quanto mais específico, melhor o resultado.",
      },
      {
        title: "7. Imagens para sites",
        body: "Heros, mockups, ilustrações e fotos de produto criadas 100% por IA — sem banco de imagens caro.",
      },
      {
        title: "8. Imagens para anúncios",
        body: "Criativos para Meta Ads e Google Ads: variações rápidas, A/B test visual e estilos que convertem.",
      },
      {
        title: "9. Vídeos para marketing",
        body: "Reels, anúncios em vídeo e VSLs gerados em minutos. Pipeline completo: ChatGPT → Midjourney → Runway → edição.",
      },
    ],
  },
  {
    n: "02",
    icon: Layers,
    title: "Fundamentos dos Sites",
    duration: "1h30",
    desc: "UX, UI, psicologia das cores, CTA e provas sociais que vendem.",
    parts: [
      {
        title: "1. Landing Pages que vendem",
        body: "Anatomia de uma LP de alta conversão: topo, dores, solução, prova, oferta, CTA. Cada seção tem 1 função clara.",
      },
      {
        title: "2. UX — experiência do usuário",
        body: "O caminho que a pessoa faz no site precisa ser óbvio. Reduza cliques, elimine atrito, leve direto ao objetivo.",
      },
      {
        title: "3. UI — interface visual",
        body: "Espaçamento, alinhamento, contraste e consistência. Boa UI é invisível: o usuário usa sem perceber.",
      },
      {
        title: "4. Psicologia das cores",
        body: "Azul = confiança, vermelho = urgência, verde = ação, preto = premium. Use cor para guiar emoção, não decorar.",
      },
      {
        title: "5. Hierarquia visual",
        body: "Tamanho, peso, cor e posição comunicam importância. O título principal salta? Está certo.",
      },
      {
        title: "6. CTA que converte",
        body: "1 ação por seção. Botão grande, texto direto (“Quero começar”), cor contrastante. Nunca “Saiba mais”.",
      },
      {
        title: "7. Tipografia",
        body: "1 fonte para títulos + 1 para corpo. Tamanho mínimo 16px. Fontes seguras: Inter, Manrope, Plus Jakarta.",
      },
      {
        title: "8. Provas sociais",
        body: "Depoimentos com foto e nome, logos de clientes, números (“+2.500 alunos”), avaliações. Sem prova, não vende.",
      },
    ],
  },
  {
    n: "03",
    icon: Brain,
    title: "ChatGPT para Sites",
    duration: "1h30",
    desc: "Prompts profissionais, copy, SEO e estruturas de página completas.",
    parts: [
      {
        title: "1. Prompts profissionais",
        body: "A fórmula dos 4 blocos: contexto + público + objetivo + estilo. Quanto mais claro, melhor o output.",
      },
      {
        title: "2. Copywriting com IA",
        body: "Use o ChatGPT como copywriter: peça headlines, subheadings, bullets de benefícios e textos persuasivos.",
      },
      {
        title: "3. SEO com ChatGPT",
        body: "Geração de meta title, meta description, palavras-chave secundárias e clusters de conteúdo.",
      },
      {
        title: "4. FAQs que tiram objeções",
        body: "Liste as 10 dúvidas reais do seu cliente e peça respostas curtas e diretas. Aumenta confiança e converte mais.",
      },
      {
        title: "5. Headlines magnéticas",
        body: "Peça 20 variações usando técnicas (curiosidade, número, promessa, contraste). Escolha a melhor e teste.",
      },
      {
        title: "6. Estruturação de ofertas",
        body: "ChatGPT monta sua oferta: produto + bônus + garantia + escassez + preço ancorado. Tudo pronto para usar.",
      },
      {
        title: "7. Estruturas de páginas completas",
        body: "Peça o wireframe textual da página: ordem das seções, headline de cada uma e conteúdo sugerido.",
      },
    ],
  },
  {
    n: "04",
    icon: Sparkles,
    title: "Lovable",
    duration: "1h30",
    desc: "Da interface à publicação: domine a ferramenta mais completa.",
    parts: [
      {
        title: "1. Interface e fluxo",
        body: "Chat à esquerda, preview à direita. Como pedir, revisar, voltar versões e organizar o projeto.",
      },
      {
        title: "2. Criando projetos do zero",
        body: "Primeiro prompt: descreva projeto, público e estilo. Use referências visuais (URLs, prints) para acelerar.",
      },
      {
        title: "3. Landing pages com Lovable",
        body: "Estrutura completa em 1 prompt + ajustes cirúrgicos. Cores, fontes, animações e responsividade.",
      },
      {
        title: "4. SaaS com Lovable",
        body: "Login, banco de dados, dashboard e CRUD. O Lovable Cloud entrega backend pronto sem código.",
      },
      {
        title: "5. Publicação e domínio",
        body: "Publish em 1 clique + conexão de domínio próprio. SSL automático e link compartilhável imediato.",
      },
    ],
  },
  {
    n: "05",
    icon: Zap,
    title: "Bolt.new",
    duration: "1h",
    desc: "Protótipos rápidos, sistemas, dashboards e deploy.",
    parts: [
      {
        title: "1. Interface do Bolt",
        body: "Editor lado a lado com preview. Edição direta de arquivos e iteração ultrarrápida.",
      },
      {
        title: "2. Construindo sistemas",
        body: "Apps com lógica interna, formulários complexos e múltiplas telas.",
      },
      {
        title: "3. Dashboards",
        body: "Cards, gráficos, tabelas e filtros prontos. Excelente para protótipos de painel admin.",
      },
      {
        title: "4. Correções rápidas",
        body: "Quando algo quebra, peça correção pontual referenciando o componente exato.",
      },
      {
        title: "5. Deploy",
        body: "Publicação direta na Netlify ou exporta para StackBlitz/GitHub.",
      },
    ],
  },
  {
    n: "06",
    icon: Brain,
    title: "Claude",
    duration: "1h",
    desc: "Código limpo, debug, componentes e otimização.",
    parts: [
      {
        title: "1. Claude para código",
        body: "O melhor LLM para gerar e refatorar código longo. Contexto enorme, raciocínio forte.",
      },
      {
        title: "2. Debug com Claude",
        body: "Cole o erro + arquivo afetado. Ele diagnostica a causa raiz e devolve o fix.",
      },
      {
        title: "3. Criação de componentes",
        body: "Peça componentes React/Vue prontos com props tipadas, acessibilidade e responsividade.",
      },
      {
        title: "4. Otimização",
        body: "Performance, code splitting, lazy load e remoção de dependências pesadas.",
      },
    ],
  },
  {
    n: "07",
    icon: Palette,
    title: "Design Profissional",
    duration: "1h",
    desc: "UI, UX, layouts premium e estruturas modernas.",
    parts: [
      {
        title: "1. Princípios de UI",
        body: "Grid de 8px, escala tipográfica, sombras suaves e bordas arredondadas consistentes.",
      },
      {
        title: "2. UX moderno",
        body: "Jornadas curtas, micro-interações, feedback visual em cada ação.",
      },
      {
        title: "3. Layouts premium",
        body: "Bento grid, glassmorphism, gradientes sutis, animações de scroll. Inspiração: Linear, Vercel, Apple.",
      },
      {
        title: "4. Estruturas modernas",
        body: "Hero com vídeo de fundo, seções com cards 3D, footer rico. Peça à IA: “estilo Linear/Stripe”.",
      },
    ],
  },
  {
    n: "08",
    icon: Bot,
    title: "Automações com IA",
    duration: "1h30",
    desc: "n8n, APIs, webhooks, WhatsApp e integrações que rodam sozinhas.",
    parts: [
      {
        title: "1. n8n na prática",
        body: "Plataforma visual de automação. Conecta apps, dispara fluxos e roda sem você abrir.",
      },
      {
        title: "2. APIs em linguagem humana",
        body: "API é a “porta” que um sistema oferece para outro. Você envia um pedido, ele responde com dados.",
      },
      {
        title: "3. Webhooks",
        body: "O contrário da API: o sistema te avisa quando algo acontece. Ex: pagamento aprovado → libera acesso.",
      },
      {
        title: "4. Automação no WhatsApp",
        body: "Conecte a API oficial + n8n + IA. Bot responde, qualifica leads e agenda sozinho.",
      },
      {
        title: "5. Integrações úteis",
        body: "Stripe → Notion, Forms → Sheets → e-mail, Lead Magnet → CRM. Tudo automático.",
      },
    ],
  },
  {
    n: "09",
    icon: Globe,
    title: "Domínio e Hospedagem",
    duration: "45min",
    desc: "Coloque seu site no ar com domínio próprio, SSL e Cloudflare.",
    parts: [
      {
        title: "1. Comprar domínio certo",
        body: "Registro.br para .com.br, Namecheap/GoDaddy para .com. R$40–R$80/ano. Nome curto e memorável.",
      },
      {
        title: "2. Hospedagem moderna",
        body: "Lovable, Vercel, Netlify entregam hospedagem grátis com performance global.",
      },
      {
        title: "3. SSL — o cadeado verde",
        body: "Vem automático em plataformas modernas. Sem SSL, Google penaliza e cliente desconfia.",
      },
      {
        title: "4. Cloudflare",
        body: "CDN grátis + proteção contra ataques + DNS rápido. Configura em 10 minutos, ganho enorme.",
      },
    ],
  },
  {
    n: "10",
    icon: Search,
    title: "SEO",
    duration: "1h",
    desc: "Básico ao avançado + Search Console e indexação no Google.",
    parts: [
      {
        title: "1. SEO básico",
        body: "Título único por página, descrição até 160 caracteres, palavra-chave no H1 e nos primeiros parágrafos.",
      },
      {
        title: "2. SEO avançado",
        body: "Schema markup, dados estruturados, link building, core web vitals e otimização semântica.",
      },
      {
        title: "3. Google Search Console",
        body: "Cadastre seu site, envie sitemap e veja quais palavras já te trazem visitas.",
      },
      {
        title: "4. Indexação",
        body: "Como pedir indexação manual, corrigir páginas bloqueadas e acompanhar cobertura.",
      },
    ],
  },
  {
    n: "11",
    icon: Megaphone,
    title: "Google Ads",
    duration: "1h30",
    desc: "Campanhas, conversões, landing pages e otimização contínua.",
    parts: [
      {
        title: "1. Estrutura de campanhas",
        body: "Conta → Campanha → Grupo de anúncios → Palavras-chave → Anúncios. Organize por intenção.",
      },
      {
        title: "2. Configurar conversões",
        body: "Tag do Google Ads no site + evento de conversão. Sem isso, você anuncia no escuro.",
      },
      {
        title: "3. Landing pages para Ads",
        body: "1 LP por campanha, mensagem alinhada ao anúncio, formulário curto, prova social acima da dobra.",
      },
      {
        title: "4. Otimização semanal",
        body: "Pause palavras caras sem conversão, suba lances nas que convertem, teste 3 anúncios por grupo.",
      },
    ],
  },
  {
    n: "12",
    icon: Briefcase,
    title: "Como Vender Sites",
    duration: "1h30",
    desc: "Instagram, WhatsApp, prospecção, fechamento e precificação.",
    parts: [
      {
        title: "1. Instagram como vitrine",
        body: "Bio clara, destaques de portfólio, reels mostrando antes/depois. Conteúdo + DM = clientes.",
      },
      {
        title: "2. WhatsApp profissional",
        body: "Conta business, catálogo de serviços, respostas rápidas e funil de qualificação.",
      },
      {
        title: "3. Prospecção ativa",
        body: "Liste 50 empresas locais com site fraco. Mande mensagem personalizada com print do problema + solução.",
      },
      {
        title: "4. Fechamento sem enrolação",
        body: "Briefing de 10 perguntas, proposta de 1 página, 50% antes + 50% na entrega, contrato simples.",
      },
      {
        title: "5. Precificação certa",
        body: "LP: R$1.500–R$3.000. Institucional: R$3.000–R$8.000. SaaS: a partir de R$8.000. Nunca abaixo de R$800.",
      },
    ],
  },
  {
    n: "13",
    icon: Wand2,
    title: "Copywriting",
    duration: "1h",
    desc: "AIDA, PAS, storytelling, headlines e CTAs irresistíveis.",
    parts: [
      {
        title: "1. AIDA",
        body: "Atenção → Interesse → Desejo → Ação. Estrutura clássica que funciona em qualquer página de venda.",
      },
      {
        title: "2. PAS",
        body: "Problema → Agitação → Solução. Use quando o cliente já sente a dor e precisa de empurrão.",
      },
      {
        title: "3. Storytelling",
        body: "Personagem + conflito + transformação. Histórias vendem mais que argumentos lógicos.",
      },
      {
        title: "4. Headlines magnéticas",
        body: "Use número, promessa específica, prazo e benefício claro. Teste 10, escolha a melhor.",
      },
      {
        title: "5. CTA poderoso",
        body: "Verbo de ação + benefício + urgência. “Quero meu site pronto hoje” > “Enviar”.",
      },
    ],
  },
  {
    n: "14",
    icon: Palette,
    title: "Figma",
    duration: "1h",
    desc: "Wireframes, protótipos e design systems profissionais.",
    parts: [
      {
        title: "1. Wireframes",
        body: "Esqueleto da página em baixa fidelidade. Define estrutura antes de pensar em cor ou fonte.",
      },
      {
        title: "2. Protótipos interativos",
        body: "Conecte telas, simule cliques e mostre o fluxo para o cliente antes de codar.",
      },
      {
        title: "3. Design Systems",
        body: "Cores, tipografia e componentes reutilizáveis. Escala projetos sem perder consistência.",
      },
    ],
  },
  {
    n: "15",
    icon: Crown,
    title: "Branding",
    duration: "1h",
    desc: "Logos, identidade visual e paletas de cor que comunicam.",
    parts: [
      {
        title: "1. Logos profissionais",
        body: "Símbolo + nome + variações (horizontal, vertical, monocromática). Use Looka, Ideogram ou Figma.",
      },
      {
        title: "2. Identidade visual completa",
        body: "Logo + paleta + tipografia + grafismos + tom de voz. Tudo coerente em todos os pontos de contato.",
      },
      {
        title: "3. Paleta de cores",
        body: "1 primária + 1 secundária + neutros. Use coolors.co ou peça para a IA gerar com justificativa.",
      },
    ],
  },
  {
    n: "16",
    icon: Wand2,
    title: "Criativos com IA",
    duration: "1h30",
    desc: "Instagram, TikTok, Facebook e Google Ads com criativos gerados por IA.",
    parts: [
      {
        title: "1. Criativos para Instagram",
        body: "Formato 4:5, hook nos primeiros 2 segundos, texto curto e CTA claro. IA gera variações em minutos.",
      },
      {
        title: "2. TikTok que viraliza",
        body: "9:16, ritmo rápido, trending audio, primeiros 3 segundos decidem tudo. Use Runway para vídeos.",
      },
      {
        title: "3. Facebook Ads",
        body: "Carrosséis, vídeos curtos e imagens estáticas. Teste 3 criativos por conjunto. IA produz 10 em 1 hora.",
      },
      {
        title: "4. Google Ads visuais",
        body: "Display, YouTube e Performance Max. Imagens e vídeos verticais geradas com Midjourney + Runway.",
      },
    ],
  },
  {
    n: "17",
    icon: BarChart3,
    title: "CRO — Otimização de Conversão",
    duration: "1h",
    desc: "Testes A/B, heatmaps e técnicas que multiplicam vendas.",
    parts: [
      {
        title: "1. Testes A/B na prática",
        body: "Mude UMA variável por vez (headline, cor de botão, oferta). Compare resultados com volume mínimo de 100 conversões.",
      },
      {
        title: "2. Heatmaps e gravações",
        body: "Use Microsoft Clarity (grátis) ou Hotjar. Veja onde clicam, até onde rolam e gravações reais.",
      },
      {
        title: "3. Aumentar conversão",
        body: "Reduza campos no formulário, adicione prova social acima do CTA, urgência real e garantia visível.",
      },
    ],
  },
  {
    n: "18",
    icon: Database,
    title: "Criação de SaaS",
    duration: "2h",
    desc: "Do MVP à publicação: banco de dados, integrações e deploy.",
    parts: [
      {
        title: "1. Validando o MVP",
        body: "1 problema + 1 solução + 1 público. Lance em 2 semanas, valide com 10 usuários reais antes de escalar.",
      },
      {
        title: "2. Modelagem de banco de dados",
        body: "Tabelas, relacionamentos e RLS. Pense nas entidades do negócio antes de codar.",
      },
      {
        title: "3. Autenticação e cobrança",
        body: "Login (e-mail, Google), Stripe para assinatura, webhook para liberar acesso.",
      },
      {
        title: "4. Integrações",
        body: "APIs externas (OpenAI, Resend, WhatsApp), webhooks de entrada e saída, automações com n8n.",
      },
      {
        title: "5. Publicação e monitoramento",
        body: "Deploy contínuo, logs de erro, métricas de uso. Sentry + PostHog + Stripe Dashboard.",
      },
    ],
  },
  {
    n: "19",
    icon: Layers,
    title: "Projetos Reais",
    duration: "2h",
    desc: "6 projetos completos: do briefing à entrega.",
    parts: [
      {
        title: "1. Barbearia",
        body: "Site com agendamento online, horários, equipe e WhatsApp integrado. Foco em conversão local.",
      },
      {
        title: "2. Restaurante",
        body: "Cardápio digital, fotos dos pratos, reservas e integração com iFood/Uber Eats.",
      },
      {
        title: "3. Clínica",
        body: "Apresentação dos médicos, especialidades, agendamento, depoimentos e blog para SEO.",
      },
      {
        title: "4. Academia",
        body: "Planos, modalidades, tour virtual, captação de leads com aula experimental gratuita.",
      },
      {
        title: "5. SaaS completo",
        body: "Landing + login + dashboard + cobrança recorrente. Exemplo real do zero ao lançamento.",
      },
      {
        title: "6. Infoproduto",
        body: "Página de vendas + checkout + área de membros + e-mail de boas-vindas. Pipeline completo.",
      },
    ],
  },
  {
    n: "20",
    icon: Rocket,
    title: "Agência de IA e Escala",
    duration: "2h",
    desc: "Monte sua agência, crie processos, contrate equipe e fature recorrente.",
    parts: [
      {
        title: "1. Posicionamento da agência",
        body: "1 nicho + 1 entrega clara. “Sites com IA para clínicas em 7 dias” vende mais que “fazemos de tudo”.",
      },
      {
        title: "2. Processos replicáveis",
        body: "Briefing padrão, template de proposta, checklist de entrega e onboarding. Sem processo não escala.",
      },
      {
        title: "3. Montando equipe enxuta",
        body: "Comece com 1 designer + 1 atendimento. Use IA como funcionário extra. Cresça só quando o caixa permitir.",
      },
      {
        title: "4. Modelo de escala",
        body: "Padronize entregas, ofereça pacotes (não orçamentos), use IA para 70% do trabalho operacional.",
      },
      {
        title: "5. Recorrência mensal",
        body: "Manutenção, hospedagem, SEO, anúncios e relatórios. R$500–R$2.000/mês por cliente. 30 clientes = R$30k fixo.",
      },
      {
        title: "6. Crescimento sustentável",
        body: "Reinvista 30% em marketing, 30% em equipe, 40% no caixa. Não cresça em dívida — cresça em margem.",
      },
    ],
  },
];

type Lesson = { moduleNumber: string; title: string; parts: Part[] } | null;
type ComplementaryVideo = {
  id: string;
  title: string;
  url: string;
  duration: string | null;
  language: string;
  has_subtitles_pt: boolean;
  description: string | null;
  topic: string | null;
};

const projects = [
  {
    url: "https://secar20dia.lovable.app/",
    title: "Secar 20 Dias",
    desc: "Landing premium de emagrecimento com foco em conversão.",
    tag: "Landing Page",
  },
  {
    url: "https://receitassaudave.lovable.app/",
    title: "Receitas Saudáveis",
    desc: "Site editorial moderno de receitas.",
    tag: "Editorial",
  },
  {
    url: "https://sonotranquil.lovable.app/",
    title: "Sono Tranquilo",
    desc: "Landing estratégica para produto digital.",
    tag: "Produto Digital",
  },
  {
    url: "https://aldeiaviking.lovable.app/",
    title: "Aldeia Viking",
    desc: "Restaurante temático com experiência imersiva.",
    tag: "Experiência",
  },
];

function AreaAluno() {
  const navigate = useNavigate();
  const [user, setUser] = useState<{ email: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [lesson, setLesson] = useState<Lesson>(null);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, session) => {
      if (!session) {
        navigate({ to: "/auth" });
      } else {
        setUser({
          email: session.user.email ?? "",
          name:
            (session.user.user_metadata?.full_name as string) ??
            (session.user.user_metadata?.name as string) ??
            session.user.email?.split("@")[0] ??
            "Aluno",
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
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-3 sm:py-4">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-sky-400 text-black">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="hidden sm:inline">Área do Aluno</span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/central"
              className="hidden md:inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs hover:bg-white/[0.05]"
            >
              <Library className="h-3.5 w-3.5" /> Central
            </Link>
            <Link
              to="/admin"
              className="hidden md:inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs hover:bg-white/[0.05]"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Admin
            </Link>
            <div className="hidden text-right sm:block">
              <div className="text-xs font-medium">{user?.name}</div>
              <div className="text-[10px] text-muted-foreground">{user?.email}</div>
            </div>
            <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-sky-400 text-sm font-semibold text-black">
              {user?.name?.[0]?.toUpperCase() ?? "A"}
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handleLogout}
              className="border-white/10 bg-white/[0.02]"
            >
              <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-10">
        {/* Welcome */}
        <div className="card-premium rounded-3xl p-4 sm:p-6 md:p-10">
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
              <div className="text-xs text-muted-foreground">
                Descreva sua ideia e receba um site premium em segundos.
              </div>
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
                <div
                  key={m.n}
                  className="card-premium group rounded-2xl p-6 transition hover:-translate-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-muted-foreground">{m.n}</span>
                    <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] text-emerald-300">
                      Liberado
                    </span>
                  </div>
                  <m.icon className="mt-4 h-5 w-5 text-violet-300" />
                  <h3 className="mt-3 text-base font-semibold tracking-tight">{m.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{m.desc}</p>
                  <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {m.parts.length} aulas · {m.duration}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setLesson({ moduleNumber: m.n, title: m.title, parts: m.parts })
                      }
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
                <div
                  key={p.url}
                  className="card-premium group overflow-hidden rounded-3xl p-3 transition hover:-translate-y-1 hover:glow-sm"
                >
                  <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-black">
                    <div className="flex items-center gap-1.5 border-b border-white/5 bg-white/[0.02] px-4 py-2.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-red-400/70" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                      <span className="ml-3 truncate text-[11px] text-muted-foreground">
                        {p.url.replace("https://", "")}
                      </span>
                    </div>
                    <div className="relative h-60 overflow-hidden bg-gradient-to-br from-zinc-900 to-black">
                      <iframe
                        src={p.url}
                        title={p.title}
                        loading="lazy"
                        className="pointer-events-none absolute left-0 top-0 origin-top-left scale-[0.55]"
                        style={{ width: "182%", height: "182%" }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4 p-5">
                    <div>
                      <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                        {p.tag}
                      </span>
                      <h3 className="mt-2 text-lg font-semibold tracking-tight">{p.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{p.desc}</p>
                    </div>
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noreferrer"
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.03] transition group-hover:bg-gradient-to-br group-hover:from-violet-500 group-hover:to-sky-400 group-hover:text-black"
                    >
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
              <LessonContent
                moduleNumber={lesson.moduleNumber}
                moduleTitle={lesson.title}
                parts={lesson.parts}
              />
              <LessonVideos
                moduleNumber={lesson.moduleNumber}
                moduleTitle={lesson.title}
                topics={lesson.parts.map((p) => p.title.replace(/^\d+\.\s*/, ""))}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}

function LessonContent({
  moduleNumber,
  moduleTitle,
  parts,
}: {
  moduleNumber: string;
  moduleTitle: string;
  parts: Part[];
}) {
  const cacheKey = `lesson-expand-v1:${moduleNumber}`;
  const [expansions, setExpansions] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem(cacheKey) ?? "[]");
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (expansions.length === parts.length && expansions.every((e) => e && e.length > 50)) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const { expandModuleLessons } = await import("@/lib/module-videos.functions");
        const res = await expandModuleLessons({
          data: { moduleTitle, parts: parts.map((p) => ({ title: p.title, body: p.body })) },
        });
        if (cancelled) return;
        setExpansions(res.expansions);
        try {
          localStorage.setItem(cacheKey, JSON.stringify(res.expansions));
        } catch {
          /* ignore */
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleNumber]);

  const renderRich = (text: string) =>
    text.split(/\n\s*\n/).map((para, i) => (
      <p key={i} className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground/85">
        {para.split(/(\*\*.+?\*\*)/g).map((part, j) =>
          part.startsWith("**") && part.endsWith("**") ? (
            <strong key={j} className="text-foreground">
              {part.slice(2, -2)}
            </strong>
          ) : (
            part
          ),
        )}
      </p>
    ));

  return (
    <>
      {parts.map((p, i) => (
        <div key={p.title} className="rounded-2xl border border-white/5 bg-white/[0.02] p-5">
          <h5 className="text-sm font-semibold tracking-tight text-foreground">{p.title}</h5>
          {expansions[i] && expansions[i].length > 50 ? (
            <div className="mt-1">{renderRich(expansions[i])}</div>
          ) : (
            <>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
              {loading && (
                <p className="mt-2 text-[11px] text-violet-300">
                  Expandindo explicação completa...
                </p>
              )}
            </>
          )}
        </div>
      ))}
    </>
  );
}

function LessonVideos({
  moduleNumber,
  moduleTitle,
  topics,
}: {
  moduleNumber: string;
  moduleTitle: string;
  topics: string[];
}) {
  const [videos, setVideos] = useState<ComplementaryVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAndEnsure = async (force = false) => {
    const num = parseInt(moduleNumber, 10);
    setLoading(true);
    const { data: mods } = await supabase.from("modules").select("id").eq("number", num).limit(1);
    const modId = mods?.[0]?.id;
    let current: ComplementaryVideo[] = [];
    if (modId) {
      const { data } = await supabase
        .from("complementary_videos")
        .select("*")
        .eq("module_id", modId)
        .order("position");
      current = (data ?? []) as ComplementaryVideo[];
      setVideos(current);
    }
    setLoading(false);

    if (force || current.length < 3) {
      setRefreshing(true);
      try {
        const { ensureModuleVideos } = await import("@/lib/module-videos.functions");
        const result = await ensureModuleVideos({
          data: { moduleNumber: num, title: moduleTitle, topics, desired: 4 },
        });
        setVideos((result.videos ?? []) as ComplementaryVideo[]);
      } catch (e) {
        console.error(e);
      } finally {
        setRefreshing(false);
      }
    }
  };

  useEffect(() => {
    fetchAndEnsure(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleNumber]);

  return (
    <div className="rounded-2xl border border-violet-400/20 bg-violet-500/[0.04] p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Youtube className="h-4 w-4 text-violet-300" />
          <h5 className="text-sm font-semibold">Vídeos Complementares do Módulo</h5>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => fetchAndEnsure(true)}
          disabled={refreshing}
          className="h-7 text-[11px]"
        >
          {refreshing ? <Loader2 className="h-3 w-3 animate-spin" /> : "Atualizar"}
        </Button>
      </div>
      {loading ? (
        <p className="mt-3 text-xs text-muted-foreground">Carregando vídeos...</p>
      ) : (
        <>
          {refreshing && (
            <p className="mt-3 text-xs text-violet-300">
              Buscando vídeos atualizados em português...
            </p>
          )}
          {videos.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {refreshing ? "Aguarde..." : "Nenhum vídeo encontrado. Clique em Atualizar."}
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {videos.map((v) => (
                <a
                  key={v.id}
                  href={v.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-xl border border-white/5 bg-black/30 p-4 transition hover:border-violet-400/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{v.title}</div>
                      {v.topic && (
                        <div className="mt-0.5 text-[11px] text-violet-300">{v.topic}</div>
                      )}
                      {v.description && (
                        <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                          {v.description}
                        </p>
                      )}
                    </div>
                    <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                    {v.duration && <span>{v.duration}</span>}
                    <span>
                      {v.language === "pt" ? "Português" : "Inglês"}
                      {v.has_subtitles_pt && v.language !== "pt" ? " · Leg PT" : ""}
                    </span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </>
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
