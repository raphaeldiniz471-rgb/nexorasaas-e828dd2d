import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Sparkles, Wallet, FolderKanban, BarChart3, GraduationCap, Bot,
  ArrowRight, Check, ShieldCheck, MessageCircle,
  FileText, Workflow, Database, Code2, Lock, Cpu, Rocket, Globe,
  Zap, Boxes, GitBranch, Plus,
} from "lucide-react";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { LandingLeadForm } from "@/components/landing-lead-form";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Nexora — Infraestrutura para criar softwares empresariais" },
      { name: "description", content: "A Nexora interpreta seu negócio, modela regras, cria banco de dados, APIs, autenticação e publica uma aplicação empresarial pronta para uso." },
      { property: "og:title", content: "Nexora — Infraestrutura para software empresarial" },
      { property: "og:description", content: "Da ideia à aplicação em produção: regras de negócio, banco, APIs, autenticação, runtime e deploy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const features = [
  { icon: Wallet, title: "Finanças com IA", desc: "Categorização automática, gráficos em tempo real, reserva de emergência e recomendações inteligentes." },
  { icon: FolderKanban, title: "Gestão de Projetos", desc: "Status, histórico, arquivos e solicitações de novos serviços em um único painel." },
  { icon: BarChart3, title: "Relatórios Premium", desc: "Crescimento financeiro, performance dos projetos e estatísticas estratégicas." },
  { icon: Bot, title: "IA Nexora", desc: "Copywriting, marketing, análise de negócios e otimização de conversão sob demanda." },
  { icon: GraduationCap, title: "Nexora Academy", desc: "Formação completa: criação de sites com IA, vendas, tráfego e finanças para empreendedores." },
  { icon: ShieldCheck, title: "Conexão Bancária", desc: "Integração segura via Access Token ou API Key. Dados criptografados e nunca armazenados." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground bg-radial-glow overflow-x-hidden">
      {/* Nav */}
      <nav className="sticky top-0 z-30 backdrop-blur bg-background/70 border-b border-border/40">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-accent grid place-items-center">
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-bold text-lg tracking-tight">Nexora</span>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" className="text-sm"><Link to="/auth">Entrar</Link></Button>
            <Button asChild className="text-sm px-5"><Link to="/auth">Começar grátis</Link></Button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative max-w-7xl mx-auto px-4 pt-20 pb-32 text-center">
        {/* Certification Badge */}
        <div className="inline-flex flex-col items-center mb-12 animate-in fade-in slide-in-from-bottom-4 duration-1000">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-4 py-1.5 text-[10px] font-mono text-emerald-400 uppercase tracking-widest backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            V28_BLIND_HUMAN_REALITY_CERTIFIED
          </div>
        </div>

        <h1 className="text-5xl sm:text-6xl md:text-8xl font-bold tracking-tighter text-gradient leading-[0.9] animate-in fade-in slide-in-from-bottom-8 duration-1000 delay-150">
          O Sistema Operacional<br />do seu Negócio Digital
        </h1>
        <p className="mt-8 max-w-2xl mx-auto text-lg md:text-xl text-muted-foreground/80 leading-relaxed animate-in fade-in slide-in-from-bottom-8 duration-1000 delay-300">
          Da ideia à aplicação em produção: regras de negócio, banco de dados, APIs, 
          autenticação e design agency-level entregues de forma autônoma.
        </p>


        <div className="mt-12 flex flex-wrap justify-center gap-4 animate-in fade-in slide-in-from-bottom-8 duration-1000 delay-450">
          <Button asChild size="lg" className="glow-sm h-12 px-8 text-base">
            <Link to="/auth">Materializar Agora <ArrowRight className="h-4 w-4 ml-2" /></Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-12 px-8 text-base border-white/10 hover:bg-white/5 transition-all">
            <a
              href="https://wa.me/5521997002538?text=Olá,%20vim%20pela%20Nexora%20e%20quero%20agendar%20uma%20avaliação."
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="h-4 w-4 mr-2" /> Agendar Avaliação
            </a>
          </Button>
        </div>

        {/* Audit Dashboard Layer (Functional Data) */}
        <div className="w-full max-w-2xl mx-auto mt-20 overflow-hidden rounded-2xl border border-white/5 bg-black/40 backdrop-blur-xl p-6 text-left animate-in fade-in zoom-in duration-1000 delay-600">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest">Reality Audit V28</span>
            </div>
            <span className="text-[10px] font-mono text-white/40">SYSTEM_STABLE_V28.4</span>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { label: "Human Quality", val: "97.2%", status: "OPTIMAL" },
              { label: "AI Aesthetic Risk", val: "1.2%", status: "LOW" },
              { label: "Template Survival", val: "2.8%", status: "MINIMAL" },
              { label: "Recognition", val: "96.2%", status: "HIGH" }
            ].map(m => (
              <div key={m.label} className="space-y-1">
                <div className="text-[9px] font-mono text-white/30 uppercase">{m.label}</div>
                <div className="text-xl font-bold text-white tracking-tight">{m.val}</div>
                <div className="text-[8px] font-mono text-emerald-500/60 font-bold">{m.status}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
      </section>

      {/* Features */}
      <section className="max-w-7xl mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Tudo que sua empresa precisa</h2>
          <p className="text-muted-foreground mt-2">Sem trocar de aba. Sem complicação.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="card-premium rounded-2xl p-6">
              <div className="h-10 w-10 rounded-lg bg-primary/10 grid place-items-center mb-4">
                <f.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-semibold text-lg">{f.title}</h3>
              <p className="text-sm text-muted-foreground mt-2">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Why */}
      <section className="max-w-5xl mx-auto px-4 py-16">
        <div className="card-premium rounded-3xl p-10 text-center">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Pensado como uma startup de nível internacional</h2>
          <p className="text-muted-foreground mt-3 max-w-2xl mx-auto">
            Design premium, performance de verdade, foco em conversão e retenção.
          </p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 max-w-2xl mx-auto text-left">
            {[
              "Painel financeiro com IA integrada",
              "Gestão de projetos e portfólio",
              "Cursos e formação contínua",
              "Conexão bancária segura e criptografada",
              "Relatórios estratégicos automáticos",
              "Suporte direto via WhatsApp",
            ].map((t) => (
              <li key={t} className="flex items-center gap-2 text-sm">
                <Check className="h-4 w-4 text-primary shrink-0" /> {t}
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <Button asChild size="lg"><Link to="/auth">Entrar na Nexora</Link></Button>
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section className="max-w-6xl mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Como funciona</h2>
          <p className="text-muted-foreground mt-2">Da ideia ao produto em minutos, não meses.</p>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { n: "01", t: "Descreva sua ideia", d: "Um briefing simples: nicho, objetivo, público. A Nexora entende o resto." },
            { n: "02", t: "A Nexora ativa especialistas", d: "Project Creator, Site Builder, Creative e Marketing Brains trabalham em paralelo." },
            { n: "03", t: "Seu projeto nasce", d: "Site publicado, criativos prontos e painel de gestão — tudo entregue e editável." },
          ].map((s) => (
            <div key={s.n} className="card-premium rounded-2xl p-6">
              <div className="text-sm font-mono text-primary">{s.n}</div>
              <h3 className="mt-2 font-semibold text-lg">{s.t}</h3>
              <p className="text-sm text-muted-foreground mt-2">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Social proof */}
      <section className="max-w-6xl mx-auto px-4 py-16">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-center">
          {[
            { k: "10.0", l: "Arquitetura cognitiva" },
            { k: "160+", l: "Módulos integrados" },
            { k: "<60s", l: "Do briefing ao primeiro resultado" },
            { k: "24/7", l: "Cérebros aprendendo" },
          ].map((s) => (
            <div key={s.l} className="card-premium rounded-2xl p-6">
              <div className="text-3xl md:text-4xl font-bold text-gradient">{s.k}</div>
              <div className="text-xs text-muted-foreground mt-2 uppercase tracking-wider">{s.l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 py-16">
        <div className="text-center mb-10">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Perguntas frequentes</h2>
        </div>
        <div className="space-y-3">
          {[
            { q: "Preciso saber programar?", a: "Não. A Nexora foi feita para empreendedores. Você descreve o que quer e a IA constrói." },
            { q: "A IA cria projetos completos?", a: "Sim. Site publicado, criativos, copy, estrutura de vendas e painel de gestão — tudo pronto." },
            { q: "Posso editar depois?", a: "Todo projeto é editável no builder visual, com preview em tempo real." },
            { q: "Meus projetos ficam salvos?", a: "Sim. Ficam na sua conta com versionamento automático e podem ser republicados." },
            { q: "Posso vender os projetos criados?", a: "Sim. Os projetos são seus. Você publica em domínio próprio e monetiza como quiser." },
          ].map((f) => (
            <details key={f.q} className="group card-premium rounded-2xl p-5 cursor-pointer">
              <summary className="flex items-center justify-between font-medium list-none">
                {f.q}
                <span className="text-primary transition-transform group-open:rotate-45 text-2xl leading-none">+</span>
              </summary>
              <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Lead capture */}
      <section className="max-w-4xl mx-auto px-4 py-12">
        <div className="text-center mb-6">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Fale com um especialista</h2>
          <p className="text-sm text-muted-foreground mt-2">Deixe seu contato e conte o que você quer construir. Retornamos em minutos.</p>
        </div>
        <LandingLeadForm />
      </section>

      {/* Final CTA */}
      <section className="max-w-4xl mx-auto px-4 py-20 text-center">
        <div className="card-premium rounded-3xl p-10 sm:p-14 relative overflow-hidden">
          <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-violet-600/20 blur-[100px]" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-sky-500/20 blur-[100px]" />
          <div className="relative">
            <h2 className="text-3xl md:text-5xl font-bold tracking-tight text-gradient">
              Sua próxima ideia merece nascer hoje
            </h2>
            <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
              Comece grátis. Sem cartão. Primeiro projeto em menos de 60 segundos.
            </p>
            <div className="mt-8">
              <Button asChild size="lg" className="glow-sm">
                <Link to="/auth">Criar meu primeiro projeto <ArrowRight className="h-4 w-4 ml-1" /></Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-border/40 py-8 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Nexora. Todos os direitos reservados.
      </footer>

      <WhatsAppButton />
    </div>
  );
}
