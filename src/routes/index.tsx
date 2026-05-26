import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Sparkles, Rocket, Zap, Code2, Palette, Database, Globe, CreditCard,
  Shield, Cpu, LayoutDashboard, Layers, ArrowRight, Check, Star,
  Wand2, Brain, Briefcase, ExternalLink, Quote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import founderImg from "@/assets/founder.png";
import fb1 from "@/assets/feedback-1.jpg";
import fb2 from "@/assets/feedback-2.jpg";
import fb3 from "@/assets/feedback-3.jpg";
import fb4 from "@/assets/feedback-4.jpg";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Criador de Sites com IA — Aprenda a Criar Sites e SaaS com IA" },
      { name: "description", content: "Curso premium para iniciantes totais criarem sites profissionais, landing pages e SaaS completos usando IA — do zero ao online." },
    ],
  }),
});

const feedbacks = [
  { img: fb1, name: "João — Afiliado", text: "Método Sono Tranquilo ficou muito bom. Entreguei o site e o cliente aprovou na hora." },
  { img: fb2, name: "Cliente Premium", text: "Nossa, ficou muito bom. Agora vou começar a vender pela internet com meu próprio site." },
  { img: fb3, name: "Aluna do Curso", text: "Nossa muito bom, eu adorei! Em poucos dias consegui criar meu primeiro site profissional." },
  { img: fb4, name: "Empreendedor", text: "Eita, ficou bom! E agora o que eu faço para vender? Já estou colocando no ar." },
];

const projects = [
  { url: "https://secar20dia.lovable.app/", title: "Secar 20 Dias", desc: "Landing page premium de emagrecimento, focada em conversão e copywriting de alto impacto.", tag: "Landing Page" },
  { url: "https://receitassaudave.lovable.app/", title: "Receitas Saudáveis", desc: "Site moderno de receitas saudáveis com design clean, fotografia e estrutura editorial.", tag: "Site Editorial" },
  { url: "https://sonotranquil.lovable.app/", title: "Sono Tranquilo", desc: "Landing page estratégica para produto digital com foco em prova social e conversão.", tag: "Produto Digital" },
  { url: "https://aldeiaviking.lovable.app/", title: "Aldeia Viking", desc: "Site premium de restaurante temático com experiência imersiva e identidade visual forte.", tag: "Experiência" },
];

const modules = [
  { n: "01", icon: Sparkles, title: "Fundamentos da Nova Era", desc: "O que é IA, como sites funcionam, front-end, back-end, domínio, hospedagem e SaaS — explicado do absoluto zero." },
  { n: "02", icon: Brain, title: "As Melhores IAs para Criar Sites", desc: "Lovable, Cursor, v0, Bolt, Framer AI, Midjourney. O que cada uma faz e quando usar." },
  { n: "03", icon: Wand2, title: "Prompts Profissionais", desc: "A arte de instruir IAs como um sênior. Frameworks de prompt que geram resultados de agência premium." },
  { n: "04", icon: Palette, title: "UX/UI Premium & Branding", desc: "Design inspirado em Apple, Linear e Stripe. Tipografia, grids, hierarquia e estética cinematográfica." },
  { n: "05", icon: Layers, title: "Landing Pages que Convertem", desc: "Estruturas modernas, copywriting, prova social e CTAs que transformam visitas em vendas." },
  { n: "06", icon: Zap, title: "Motion Design & Microinterações", desc: "Animações de scroll, parallax, partículas e transições suaves que elevam qualquer projeto." },
  { n: "07", icon: Database, title: "Backend, APIs & Banco de Dados", desc: "Autenticação, dashboards, integrações e tudo que um SaaS de verdade precisa." },
  { n: "08", icon: CreditCard, title: "Monetização & Pagamentos", desc: "Stripe, assinaturas, planos, checkout. Como cobrar pelos sites e SaaS que você cria." },
  { n: "09", icon: Globe, title: "Domínio, Deploy & Performance", desc: "Coloque seu site no ar com domínio próprio, SSL, otimização e velocidade de startup bilionária." },
  { n: "10", icon: Briefcase, title: "Portfólio & Carreira", desc: "Como precificar, atender clientes, construir autoridade e viver de criação de sites com IA." },
];

const features = [
  { icon: Rocket, title: "Do Zero ao Online", desc: "Você termina com sites reais funcionando na internet, não apenas teoria." },
  { icon: Cpu, title: "Sem Saber Programar", desc: "A IA escreve o código. Você aprende a dirigir como um arquiteto." },
  { icon: LayoutDashboard, title: "Projetos Reais", desc: "Landing pages, SaaS, dashboards, e-commerce — tudo construído na prática." },
  { icon: Shield, title: "Suporte & Comunidade", desc: "Acesso a um grupo exclusivo de criadores e mentoria contínua." },
];

const stack = ["Lovable", "Cursor", "v0", "Bolt", "Framer", "Vercel", "Supabase", "Stripe", "Figma", "GPT-5", "Claude", "Midjourney"];

function Index() {
  return (
    <main className="relative min-h-screen bg-background text-foreground overflow-x-hidden">
      {/* NAV */}
      <header className="fixed top-0 z-50 w-full border-b border-white/5 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <a href="#" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-sky-400 text-black">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="hidden sm:inline">Criador de Sites com IA</span>
          </a>
          <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
            <a href="#projetos" className="hover:text-foreground transition">Projetos</a>
            <a href="#feedbacks" className="hover:text-foreground transition">Alunos</a>
            <a href="#modulos" className="hover:text-foreground transition">Módulos</a>
            <a href="#faq" className="hover:text-foreground transition">FAQ</a>
          </nav>
          <Button asChild size="sm" className="bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90 glow-sm">
            <Link to="/auth">Entrar <ArrowRight className="h-4 w-4" /></Link>
          </Button>
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden pt-28 pb-16 md:pt-36 md:pb-24">
        {/* background fx */}
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-[0.07]" />
        <div className="pointer-events-none absolute inset-0 bg-radial-glow" />
        <div className="pointer-events-none absolute top-1/4 -left-32 h-[420px] w-[420px] rounded-full bg-violet-600/20 blur-[120px]" />
        <div className="pointer-events-none absolute bottom-0 -right-32 h-[420px] w-[420px] rounded-full bg-sky-500/20 blur-[120px]" />

        {/* floating dashboard chips */}
        <div className="pointer-events-none absolute left-6 top-32 hidden lg:block float-up">
          <div className="card-premium rounded-xl px-4 py-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-2"><Code2 className="h-3.5 w-3.5 text-violet-300" /> deploy.success</div>
            <div className="mt-1 font-mono text-[10px] text-sky-300">200 ok · 0.4s</div>
          </div>
        </div>
        <div className="pointer-events-none absolute right-6 top-48 hidden lg:block float-up" style={{ animationDelay: "1.2s" }}>
          <div className="card-premium rounded-xl px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-muted-foreground"><Sparkles className="h-3.5 w-3.5 text-sky-300" /> AI building UI…</div>
            <div className="mt-1 h-1 w-32 overflow-hidden rounded-full bg-white/5">
              <div className="h-full w-2/3 bg-gradient-to-r from-violet-500 to-sky-400 shimmer" />
            </div>
          </div>
        </div>

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-muted-foreground backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 pulse-glow" />
              Turma 2026 · Vagas Limitadas
            </div>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
              Aprenda a Criar <span className="text-gradient">Sites e SaaS com IA</span> Mesmo Sem Saber Programar
            </h1>
            <p className="mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg">
              O curso definitivo para iniciantes totais criarem sites profissionais, landing pages modernas, sistemas e SaaS completos usando inteligência artificial — do absoluto zero até colocar tudo no ar com domínio próprio, hospedagem e estrutura de startup bilionária.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90 glow">
                <Link to="/auth">Começar Agora <ArrowRight className="h-4 w-4" /></Link>
              </Button>
              <Button size="lg" variant="outline" className="border-white/10 bg-white/[0.02] backdrop-blur hover:bg-white/[0.05]">
                <a href="#projetos" className="flex items-center gap-2">Ver Projetos</a>
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                {[...Array(5)].map((_, i) => <Star key={i} className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />)}
                <span className="ml-1">4.9 · +2.000 alunos</span>
              </div>
              <div className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-emerald-400" /> Acesso vitalício</div>
              <div className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-emerald-400" /> Suporte premium</div>
            </div>
          </div>

          {/* FOUNDER PHOTO */}
          <div className="relative lg:col-span-5">
            <div className="relative mx-auto max-w-[420px]">
              {/* glow disc */}
              <div className="absolute inset-0 -z-10 translate-y-8 scale-95 rounded-full bg-gradient-to-tr from-violet-600/40 via-fuchsia-500/20 to-sky-400/40 blur-3xl" />
              {/* spotlight ring */}
              <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-b from-white/[0.06] to-transparent" />
              <img
                src={founderImg}
                alt="Fundador do curso Criador de Sites com IA"
                className="relative z-10 w-full select-none drop-shadow-[0_30px_60px_rgba(139,92,246,0.35)]"
              />
              {/* bottom reflective shadow */}
              <div className="absolute -bottom-2 left-1/2 h-10 w-3/4 -translate-x-1/2 rounded-[50%] bg-black/60 blur-2xl" />
              {/* badge */}
              <div className="absolute -left-2 bottom-10 z-20 card-premium rounded-xl px-3 py-2 text-xs float-up" style={{ animationDelay: "0.6s" }}>
                <div className="flex items-center gap-2"><GradientDot /> Fundador & Mentor</div>
              </div>
              <div className="absolute -right-2 top-10 z-20 card-premium rounded-xl px-3 py-2 text-xs float-up" style={{ animationDelay: "1.4s" }}>
                <div className="flex items-center gap-2 text-emerald-300"><Check className="h-3.5 w-3.5" /> +2.000 alunos</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEEDBACKS / PROVA SOCIAL */}
      <section id="feedbacks" className="relative py-24">
        <div className="pointer-events-none absolute inset-0 bg-radial-glow opacity-50" />
        <div className="relative mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Provas Reais</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">
              O que os <span className="text-gradient">alunos estão dizendo</span>
            </h2>
            <p className="mt-4 text-muted-foreground">
              Resultados reais de quem começou do zero e hoje cria, entrega e vende sites profissionais usando IA.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {feedbacks.map((f, i) => (
              <div key={i} className="card-premium group relative overflow-hidden rounded-2xl p-4 transition hover:-translate-y-1 hover:glow-sm">
                <div className="relative overflow-hidden rounded-xl border border-white/5 bg-black/40">
                  <img src={f.img} alt={`Feedback de ${f.name}`} className="h-72 w-full object-cover object-top transition duration-700 group-hover:scale-[1.03]" loading="lazy" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                </div>
                <div className="mt-4 flex items-center gap-1">
                  {[...Array(5)].map((_, k) => <Star key={k} className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />)}
                </div>
                <p className="mt-2 text-sm text-muted-foreground"><Quote className="mr-1 inline h-3.5 w-3.5 text-violet-300" />{f.text}</p>
                <p className="mt-3 text-xs font-medium text-foreground/90">{f.name}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 grid grid-cols-2 gap-4 text-center md:grid-cols-4">
            {[
              { k: "+2.000", v: "Alunos ativos" },
              { k: "+500", v: "Sites no ar" },
              { k: "4.9/5", v: "Avaliação média" },
              { k: "24/7", v: "Suporte premium" },
            ].map((s) => (
              <div key={s.v} className="card-premium rounded-2xl px-4 py-6">
                <div className="text-2xl font-semibold text-gradient">{s.k}</div>
                <div className="mt-1 text-xs text-muted-foreground">{s.v}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PROJETOS */}
      <section id="projetos" className="relative py-24">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-[0.05]" />
        <div className="relative mx-auto max-w-7xl px-6">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Vitrine Oficial</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">
                Projetos <span className="text-gradient">Criados</span>
              </h2>
              <p className="mt-4 text-muted-foreground">
                Sites reais publicados na internet — construídos do zero com IA seguindo o método do curso.
              </p>
            </div>
            <a href="#" className="text-sm text-muted-foreground hover:text-foreground transition">Ver todos →</a>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
            {projects.map((p) => (
              <a
                key={p.url}
                href={p.url}
                target="_blank"
                rel="noreferrer"
                className="card-premium group relative overflow-hidden rounded-3xl p-3 transition duration-500 hover:-translate-y-1 hover:glow"
              >
                <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-black">
                  <div className="flex items-center gap-1.5 border-b border-white/5 bg-white/[0.02] px-4 py-2.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-400/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                    <span className="ml-3 truncate text-[11px] text-muted-foreground">{p.url.replace("https://", "")}</span>
                  </div>
                  <div className="relative h-72 overflow-hidden bg-gradient-to-br from-zinc-900 to-black">
                    <iframe
                      src={p.url}
                      title={p.title}
                      loading="lazy"
                      className="pointer-events-none absolute left-0 top-0 origin-top-left scale-[0.55] transition duration-700 group-hover:scale-[0.58]"
                      style={{ width: "182%", height: "182%" }}
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-black/0" />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-4 p-5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">{p.tag}</span>
                    </div>
                    <h3 className="mt-2 text-lg font-semibold tracking-tight">{p.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{p.desc}</p>
                  </div>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.03] transition group-hover:bg-gradient-to-br group-hover:from-violet-500 group-hover:to-sky-400 group-hover:text-black">
                    <ExternalLink className="h-4 w-4" />
                  </span>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* STACK */}
      <section id="stack" className="relative border-y border-white/5 py-12">
        <div className="mx-auto max-w-7xl px-6">
          <p className="text-center text-xs uppercase tracking-[0.2em] text-muted-foreground">Stack ensinada no curso</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {stack.map((t) => (
              <span key={t} className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-muted-foreground">{t}</span>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="relative py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div key={f.title} className="card-premium rounded-2xl p-6 transition hover:-translate-y-1">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-500/20 to-sky-400/20 text-violet-200">
                  <f.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold tracking-tight">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MÓDULOS */}
      <section id="modulos" className="relative py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Trilha completa</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">10 módulos · <span className="text-gradient">do zero ao SaaS</span></h2>
          </div>
          <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {modules.map((m) => (
              <div key={m.n} className="card-premium group rounded-2xl p-6 transition hover:-translate-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted-foreground">{m.n}</span>
                  <m.icon className="h-4 w-4 text-violet-300" />
                </div>
                <h3 className="mt-4 text-base font-semibold tracking-tight">{m.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{m.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="relative py-24">
        <div className="mx-auto max-w-3xl px-6">
          <div className="text-center">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Dúvidas</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Perguntas frequentes</h2>
          </div>
          <Accordion type="single" collapsible className="mt-10">
            {[
              { q: "Preciso saber programar?", a: "Não. O curso foi desenhado para iniciantes totais. A IA escreve o código — você aprende a guiar como um arquiteto." },
              { q: "Quanto tempo leva para criar meu primeiro site?", a: "A maioria dos alunos coloca o primeiro site no ar na primeira semana." },
              { q: "Vou conseguir vender os sites que criar?", a: "Sim. Temos módulos completos sobre precificação, atendimento e portfólio." },
              { q: "Tenho acesso vitalício?", a: "Sim. Acesso vitalício a todas as aulas, atualizações e à comunidade premium." },
              { q: "Como funciona o suporte?", a: "Suporte direto na comunidade exclusiva, com mentorias e respostas rápidas." },
            ].map((f, i) => (
              <AccordionItem key={i} value={`i-${i}`} className="border-white/5">
                <AccordionTrigger className="text-left">{f.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* CTA */}
      <section className="relative py-24">
        <div className="mx-auto max-w-5xl px-6">
          <div className="card-premium relative overflow-hidden rounded-3xl p-10 text-center md:p-16">
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-violet-600/20 via-transparent to-sky-500/20" />
            <h2 className="relative text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">
              Você vai <span className="text-gradient">assistir ou criar?</span>
            </h2>
            <p className="relative mx-auto mt-4 max-w-xl text-muted-foreground">
              Entre para a nova era. Construa sites e SaaS reais com IA — e viva disso.
            </p>
            <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg" className="bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90 glow">
                <Link to="/auth">Começar Agora <ArrowRight className="h-4 w-4" /></Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/5 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-xs text-muted-foreground md:flex-row">
          <span>© {new Date().getFullYear()} Criador de Sites com IA. Todos os direitos reservados.</span>
          <span>Feito com IA · Hospedado em escala global</span>
        </div>
      </footer>
    </main>
  );
}

function GradientDot() {
  return <span className="h-2 w-2 rounded-full bg-gradient-to-br from-violet-400 to-sky-400" />;
}
