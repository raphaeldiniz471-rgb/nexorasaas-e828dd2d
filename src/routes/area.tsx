import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Sparkles, LogOut, Play, ExternalLink, CheckCircle2, Loader2,
  Brain, Wand2, Palette, Layers, Zap, Database, CreditCard, Globe, Briefcase,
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
  lessons: number;
  free: boolean;
  video: string;
  parts: Part[];
};

const modules: Module[] = [
  {
    n: "01", icon: Sparkles, title: "Fundamentos da Nova Era",
    desc: "O que é IA, como sites funcionam, domínio, hospedagem e SaaS — do absoluto zero.",
    lessons: 6, free: true, video: "https://www.youtube.com/embed/3qHkcs3kG44",
    parts: [
      { title: "1. O que é um site moderno", body: "Entenda a diferença entre site institucional, landing page, sistema web e SaaS. Por que hoje qualquer pessoa pode criar projetos de nível profissional usando IA, sem escrever código." },
      { title: "2. Como a internet funciona", body: "Domínio, DNS, hospedagem, servidores e HTTPS explicados de forma simples. Tudo o que acontece entre digitar o endereço e a página aparecer." },
      { title: "3. O papel da IA na criação web", body: "Como modelos como GPT, Claude e Gemini geram código, design e copy. O que delegar à IA e o que você ainda precisa decidir como criador." },
      { title: "4. Seu primeiro projeto em minutos", body: "Passo a passo prático: do prompt inicial até ver o site rodando no navegador. Foco em velocidade e clareza." },
    ],
  },
  {
    n: "02", icon: Brain, title: "As Melhores IAs para Criar Sites",
    desc: "Lovable, Cursor, v0, Bolt, Framer AI. Quando usar cada uma.",
    lessons: 8, free: true, video: "https://www.youtube.com/embed/2TofunAI6fU",
    parts: [
      { title: "1. Mapa das ferramentas em 2026", body: "Lovable, Cursor, v0, Bolt, Framer AI, Replit. Para que cada uma é melhor: landing pages, SaaS, protótipos rápidos, design ou produção." },
      { title: "2. Lovable em profundidade", body: "Como criar projetos completos com backend, banco de dados e autenticação. Boas práticas de prompt e de iteração." },
      { title: "3. Combinando ferramentas", body: "Quando começar no v0/Bolt para visual rápido e migrar para Lovable. Quando usar Cursor para refinamentos finos." },
      { title: "4. Workflow profissional", body: "Estrutura de pastas, versionamento, deploy contínuo e como manter qualidade em projetos reais." },
    ],
  },
  {
    n: "03", icon: Wand2, title: "Prompts Profissionais",
    desc: "Frameworks de prompt que geram resultados de agência premium.",
    lessons: 7, free: true, video: "https://www.youtube.com/embed/jC4v5AS4RIM",
    parts: [
      { title: "1. Anatomia de um prompt premium", body: "Contexto, persona, objetivo, restrições e formato de saída. Por que prompts curtos geram resultados genéricos." },
      { title: "2. Framework C.R.A.F.T", body: "Contexto, Resultado, Ações, Formato e Tom. Aplicação prática para gerar páginas, componentes e copy." },
      { title: "3. Prompts para design", body: "Como descrever estética, paleta, tipografia, layout e referências (Apple, Linear, Stripe) para a IA executar com precisão." },
      { title: "4. Iteração inteligente", body: "Como evoluir um resultado em vez de recomeçar. Comandos cirúrgicos para refinar sem destruir o que já está bom." },
    ],
  },
  {
    n: "04", icon: Palette, title: "UX/UI Premium & Branding",
    desc: "Design inspirado em Apple, Linear e Stripe.",
    lessons: 9, free: true, video: "https://www.youtube.com/embed/_2LLXnUdUIc",
    parts: [
      { title: "1. Princípios de design premium", body: "Hierarquia, contraste, espaçamento e ritmo visual. O que separa um site amador de um site de referência." },
      { title: "2. Sistema de cores e tipografia", body: "Como escolher paleta, tokens semânticos e pares tipográficos que transmitem autoridade e modernidade." },
      { title: "3. Componentes e consistência", body: "Botões, cards, inputs e estados. Construindo um design system reutilizável que escala." },
      { title: "4. Branding aplicado", body: "Logo, identidade visual e voz da marca traduzidos para o produto digital." },
    ],
  },
  {
    n: "05", icon: Layers, title: "Landing Pages que Convertem",
    desc: "Estruturas modernas, copywriting e CTAs que vendem.",
    lessons: 10, free: true, video: "https://www.youtube.com/embed/9bZkp7q19f0",
    parts: [
      { title: "1. Estrutura de alta conversão", body: "Hero, prova social, benefícios, objeções, oferta e CTA final. A ordem importa." },
      { title: "2. Copywriting persuasivo", body: "Headlines magnéticas, subheads que vendem o clique e bullets focados em transformação, não em features." },
      { title: "3. Provas sociais reais", body: "Depoimentos, estudos de caso, números e selos. Como apresentar para gerar confiança imediata." },
      { title: "4. CTAs que funcionam", body: "Copy, posicionamento, cor, hierarquia e fricção. Pequenos ajustes que dobram conversão." },
    ],
  },
  {
    n: "06", icon: Zap, title: "Motion Design & Microinterações",
    desc: "Animações cinematográficas que elevam qualquer projeto.",
    lessons: 6, free: true, video: "https://www.youtube.com/embed/JE0Vp0Q9LAk",
    parts: [
      { title: "1. Princípios de animação web", body: "Easing, duração, antecipação e propósito. Quando animar e quando não animar." },
      { title: "2. Scroll animations modernas", body: "Fade-ins, paralaxe sutil, reveals e sticky sections. Construindo narrativa visual ao rolar." },
      { title: "3. Microinterações premium", body: "Hover states, transições de página, feedback de cliques e loaders elegantes." },
      { title: "4. Performance e acessibilidade", body: "Como manter 60fps e respeitar prefers-reduced-motion sem perder o impacto." },
    ],
  },
  {
    n: "07", icon: Database, title: "Backend, APIs & Banco de Dados",
    desc: "Autenticação, dashboards e tudo que um SaaS precisa.",
    lessons: 12, free: true, video: "https://www.youtube.com/embed/zxJW6PHwhRA",
    parts: [
      { title: "1. Bancos de dados na prática", body: "Tabelas, relações, índices e segurança em nível de linha (RLS). Modelagem para apps reais." },
      { title: "2. Autenticação completa", body: "Email/senha, login social (Google), recuperação de senha e proteção de rotas." },
      { title: "3. APIs e funções serverless", body: "Como criar endpoints, validar entradas e integrar com serviços externos com segurança." },
      { title: "4. Construindo um SaaS de verdade", body: "Multi-tenant, planos, dashboards, permissões e tudo que separa um protótipo de um produto." },
    ],
  },
  {
    n: "08", icon: CreditCard, title: "Monetização & Pagamentos",
    desc: "Stripe, assinaturas, planos e checkout.",
    lessons: 8, free: true, video: "https://www.youtube.com/embed/Yrtm7d3TJbs",
    parts: [
      { title: "1. Modelos de negócio digital", body: "Cobrança única, assinaturas, freemium, créditos e marketplaces. Qual escolher para cada produto." },
      { title: "2. Stripe do zero", body: "Conta, produtos, preços, checkout hospedado e webhooks. Tudo configurado de ponta a ponta." },
      { title: "3. Planos e upgrades", body: "Free, Pro e Enterprise. Como estruturar limites, recursos e upgrades dentro do app." },
      { title: "4. Cobrança recorrente", body: "Trials, cancelamentos, dunning e métricas (MRR, churn, LTV) que importam de verdade." },
    ],
  },
  {
    n: "09", icon: Globe, title: "Domínio, Deploy & Performance",
    desc: "Coloque seu site no ar com domínio próprio e SSL.",
    lessons: 7, free: true, video: "https://www.youtube.com/embed/bMknfKXIFA8",
    parts: [
      { title: "1. Comprando e configurando domínio", body: "Onde comprar, como apontar DNS e ligar ao projeto. SSL automático e domínio profissional em minutos." },
      { title: "2. Deploy contínuo", body: "Cada alteração publicada automaticamente. Ambientes de preview vs produção." },
      { title: "3. Performance real", body: "Core Web Vitals, imagens otimizadas, lazy loading e caching. Site rápido converte mais." },
      { title: "4. SEO técnico", body: "Title, meta description, Open Graph, sitemap e dados estruturados. Para ser encontrado no Google." },
    ],
  },
  {
    n: "10", icon: Briefcase, title: "Portfólio & Carreira",
    desc: "Como precificar, atender clientes e viver disso.",
    lessons: 9, free: true, video: "https://www.youtube.com/embed/UB1O30fR-EE",
    parts: [
      { title: "1. Portfólio que vende sozinho", body: "Quais projetos mostrar, como apresentar resultados e construir credibilidade desde o primeiro cliente." },
      { title: "2. Precificação inteligente", body: "Por projeto, por hora, por valor e por retainer. Quando cobrar quanto sem se desvalorizar." },
      { title: "3. Atendimento ao cliente", body: "Briefing, contrato, escopo, revisões e entregas. Processos que evitam dor de cabeça." },
      { title: "4. Escalando como criador", body: "De freelancer a estúdio. Produtos digitais, templates, comunidades e renda recorrente com IA." },
    ],
  },
];

type Lesson = { title: string; video: string; parts: Part[] } | null;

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
          <div className="flex items-center gap-3">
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
            Continue de onde parou. Sua jornada para criar sites e SaaS com IA começa agora.
          </p>
          <div className="mt-6 grid grid-cols-3 gap-4">
            <Stat label="Progresso" value="14%" />
            <Stat label="Módulos" value="2 / 10" />
            <Stat label="Projetos" value="4" />
          </div>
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
                    <span>{m.lessons} aulas</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => m.video && setLesson({ title: m.title, video: m.video, parts: m.parts })}
                      className="h-7 px-2 text-xs hover:bg-white/[0.05]"
                    >
                      <Play className="h-3 w-3" /> Assistir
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
            <DialogDescription>Aula em vídeo · Curso Criador de Sites com IA</DialogDescription>
          </DialogHeader>
          <div className="aspect-video w-full overflow-hidden bg-black">
            {lesson && (
              <iframe
                src={lesson.video}
                title={lesson.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            )}
          </div>
          {lesson && (
            <div className="space-y-5 px-6 py-6">
              <h4 className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Conteúdo do módulo</h4>
              {lesson.parts.map((p) => (
                <div key={p.title} className="rounded-2xl border border-white/5 bg-white/[0.02] p-5">
                  <h5 className="text-sm font-semibold tracking-tight text-foreground">{p.title}</h5>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>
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
