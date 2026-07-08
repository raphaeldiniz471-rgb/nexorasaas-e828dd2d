import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Sparkles, Wallet, FolderKanban, BarChart3, GraduationCap, Bot,
  ArrowRight, Check, ShieldCheck, MessageCircle, Zap, Rocket, Lock,
  TrendingUp, Users, Star, Play, Clock,
} from "lucide-react";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { submitLandingLead } from "@/lib/landing-leads.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Nexora — Sistema Operacional do seu Negócio | Cadastro Grátis" },
      { name: "description", content: "Plataforma all-in-one com IA: finanças, projetos, CRM, cursos, criativos e automação. Comece grátis e escale seu negócio com a Nexora." },
      { property: "og:title", content: "Nexora — Comece grátis o SaaS all-in-one com IA" },
      { property: "og:description", content: "Finanças com IA, gestão de projetos, CRM, cursos, criativos e automação em um único painel premium." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://mynexora.org/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://mynexora.org/" }],
  }),
});

const WHATSAPP_URL =
  "https://wa.me/5521997002538?text=" +
  encodeURIComponent("Olá, vim pela Nexora e quero começar agora.");

const benefits = [
  { icon: Wallet, title: "Finanças com IA", desc: "Categorização automática, gráficos em tempo real e recomendações inteligentes." },
  { icon: FolderKanban, title: "Gestão de Projetos", desc: "Kanban, status, arquivos e solicitações — um painel só." },
  { icon: Bot, title: "IA Nexora integrada", desc: "Copywriting, criativos, análise de negócio e otimização de conversão." },
  { icon: BarChart3, title: "Relatórios premium", desc: "Crescimento, performance e estatísticas estratégicas automáticas." },
  { icon: GraduationCap, title: "Nexora Academy", desc: "Cursos de vendas, tráfego, IA e finanças para empreendedores." },
  { icon: ShieldCheck, title: "Segurança bancária", desc: "Conexão criptografada. Seus dados nunca são armazenados em texto puro." },
];

const steps = [
  { n: "01", title: "Crie sua conta grátis", desc: "Em menos de 60 segundos você já está dentro do painel." },
  { n: "02", title: "Conecte seus dados", desc: "Banco, CRM, agenda e projetos em poucos cliques." },
  { n: "03", title: "Deixe a IA trabalhar", desc: "A Nexora organiza, analisa e recomenda ações todos os dias." },
];

const differentials = [
  { icon: Zap, t: "Setup em minutos", d: "Zero fricção. Comece hoje mesmo." },
  { icon: Lock, t: "Dados criptografados", d: "Padrão bancário de segurança." },
  { icon: Rocket, t: "Escala com você", d: "Do freelancer à empresa consolidada." },
  { icon: Clock, t: "Suporte humano", d: "WhatsApp direto com nosso time." },
];

const stats = [
  { v: "10k+", l: "Empreendedores ativos" },
  { v: "99.9%", l: "Uptime da plataforma" },
  { v: "4.9/5", l: "Satisfação dos clientes" },
  { v: "24/7", l: "Suporte disponível" },
];

const testimonials = [
  { name: "Camila R.", role: "CEO • Studio Belle", text: "Substituí 5 ferramentas por uma. O painel financeiro com IA salvou meu mês." },
  { name: "Rafael M.", role: "Agência Norte", text: "A gestão de projetos e o CRM integrados fizeram nosso faturamento subir 38%." },
  { name: "Juliana T.", role: "Clínica Vértice", text: "Design premium e velocidade absurda. Nunca vi um SaaS brasileiro assim." },
];

const faqs = [
  { q: "Preciso pagar para começar?", a: "Não. Você cria sua conta grátis e testa todos os módulos essenciais imediatamente." },
  { q: "A Nexora conecta com o meu banco?", a: "Sim, via integração segura e criptografada. Suportamos os principais bancos brasileiros." },
  { q: "Meus dados ficam seguros?", a: "Usamos criptografia ponta a ponta e nunca armazenamos credenciais bancárias em texto puro." },
  { q: "Consigo cancelar quando quiser?", a: "Sim, sem multa, sem fidelidade. Cancele com 1 clique dentro do painel." },
  { q: "A IA substitui contador ou gestor?", a: "Não substitui — potencializa. Ela automatiza o operacional para você focar no estratégico." },
];

function Landing() {
  const submit = useServerFn(submitLandingLead);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", whatsapp: "", company: "", message: "" });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      await submit({ data: { ...form, source: "landing-hero-form" } });
      toast.success("Recebemos seu contato! Abrindo WhatsApp…");
      const waText = encodeURIComponent(
        `Olá! Sou ${form.name}. ${form.message || "Quero começar com a Nexora."}${form.email ? ` (${form.email})` : ""}`,
      );
      window.open(`https://wa.me/5521997002538?text=${waText}`, "_blank");
      setForm({ name: "", email: "", whatsapp: "", company: "", message: "" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground bg-radial-glow">
      {/* Nav mínimo */}
      <nav className="sticky top-0 z-30 backdrop-blur bg-background/70 border-b border-border/40">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-accent grid place-items-center">
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-bold text-lg tracking-tight">Nexora</span>
          </div>
          <Button asChild size="sm" className="glow-sm">
            <Link to="/auth">Começar grátis <ArrowRight className="h-3.5 w-3.5 ml-1" /></Link>
          </Button>
        </div>
      </nav>

      {/* HERO + FORM lado a lado */}
      <section id="hero" className="relative max-w-7xl mx-auto px-4 pt-14 sm:pt-20 pb-16">
        <div className="grid lg:grid-cols-[1.1fr_1fr] gap-10 lg:gap-14 items-center">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
              Novo · IA Nexora integrada em todos os módulos
            </div>
            <h1 className="mt-6 text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-[1.05]">
              O sistema operacional{" "}
              <span className="text-gradient">do seu negócio</span>
            </h1>
            <p className="mt-5 text-lg text-muted-foreground max-w-xl">
              Finanças com IA, projetos, CRM, cursos, criativos e automação — em uma única
              plataforma premium. Comece grátis em 60 segundos.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg" className="glow-sm">
                <Link to="/auth">Cadastrar grátis <ArrowRight className="h-4 w-4 ml-1" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4 mr-1" /> Falar no WhatsApp
                </a>
              </Button>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-primary" /> Sem cartão de crédito</li>
              <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-primary" /> Cancele quando quiser</li>
              <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-primary" /> Dados criptografados</li>
            </ul>
          </div>

          {/* Form principal */}
          <form
            onSubmit={onSubmit}
            className="card-premium rounded-2xl p-6 sm:p-7 space-y-3 border border-primary/20 shadow-2xl shadow-primary/10"
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Rocket className="h-4 w-4 text-primary" /> Comece grátis agora
            </div>
            <Input required placeholder="Seu nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} />
            <Input required type="email" placeholder="Seu melhor email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} maxLength={255} />
            <Input placeholder="WhatsApp (opcional)" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} maxLength={40} />
            <Input placeholder="Empresa (opcional)" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} maxLength={160} />
            <Textarea placeholder="Como podemos ajudar? (opcional)" rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} maxLength={2000} />
            <Button type="submit" size="lg" className="w-full glow-sm" disabled={loading}>
              {loading ? "Enviando…" : (<>Quero começar <ArrowRight className="h-4 w-4 ml-1" /></>)}
            </Button>
            <p className="text-[11px] text-muted-foreground text-center">
              Ao continuar, você concorda com nossos termos. Sem spam.
            </p>
          </form>
        </div>
      </section>

      {/* Stats */}
      <section className="border-y border-border/40 bg-card/30">
        <div className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {stats.map((s) => (
            <div key={s.l}>
              <div className="text-2xl sm:text-3xl font-bold text-gradient">{s.v}</div>
              <div className="text-xs sm:text-sm text-muted-foreground mt-1">{s.l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Benefícios */}
      <section className="max-w-7xl mx-auto px-4 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Tudo que sua empresa precisa</h2>
          <p className="text-muted-foreground mt-2">Sem trocar de aba. Sem complicação. Sem planilha.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {benefits.map((f) => (
            <div key={f.title} className="card-premium rounded-2xl p-6 hover:border-primary/40 transition-colors">
              <div className="h-10 w-10 rounded-lg bg-primary/10 grid place-items-center mb-4">
                <f.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-semibold text-lg">{f.title}</h3>
              <p className="text-sm text-muted-foreground mt-2">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Como funciona */}
      <section className="max-w-7xl mx-auto px-4 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Como funciona</h2>
          <p className="text-muted-foreground mt-2">Do zero ao painel completo em 3 passos.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {steps.map((s) => (
            <div key={s.n} className="card-premium rounded-2xl p-6 relative overflow-hidden">
              <div className="text-5xl font-black text-primary/20 absolute -top-2 -right-1">{s.n}</div>
              <h3 className="font-semibold text-lg relative">{s.title}</h3>
              <p className="text-sm text-muted-foreground mt-2 relative">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Diferenciais */}
      <section className="max-w-7xl mx-auto px-4 py-20">
        <div className="grid md:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Por que Nexora?</h2>
            <p className="text-muted-foreground mt-3">
              Feita como uma startup de nível internacional. Design premium, performance real,
              foco em conversão e retenção.
            </p>
            <div className="mt-8 grid sm:grid-cols-2 gap-4">
              {differentials.map((d) => (
                <div key={d.t} className="flex gap-3">
                  <div className="h-10 w-10 shrink-0 rounded-lg bg-accent/15 grid place-items-center">
                    <d.icon className="h-5 w-5 text-accent" />
                  </div>
                  <div>
                    <div className="font-semibold">{d.t}</div>
                    <div className="text-sm text-muted-foreground">{d.d}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative">
            <div className="card-premium rounded-3xl p-8 bg-gradient-to-br from-primary/10 via-transparent to-accent/10">
              <div className="aspect-video rounded-xl bg-gradient-to-br from-primary/30 to-accent/30 grid place-items-center relative overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.15),transparent_60%)]" />
                <Play className="h-16 w-16 text-white/90 relative" />
              </div>
              <div className="mt-4 flex items-center gap-3">
                <TrendingUp className="h-5 w-5 text-primary" />
                <div>
                  <div className="font-semibold text-sm">+38% de faturamento médio</div>
                  <div className="text-xs text-muted-foreground">nos primeiros 90 dias de uso</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Prova social + depoimentos */}
      <section className="max-w-7xl mx-auto px-4 py-20">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-border/60 px-3 py-1 text-xs">
            <Users className="h-3.5 w-3.5 text-primary" /> Mais de 10.000 empreendedores confiam
          </div>
          <h2 className="mt-4 text-3xl md:text-4xl font-bold tracking-tight">O que dizem sobre a Nexora</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {testimonials.map((t) => (
            <div key={t.name} className="card-premium rounded-2xl p-6">
              <div className="flex gap-0.5 text-primary">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-primary" />
                ))}
              </div>
              <p className="mt-3 text-sm text-foreground/90">"{t.text}"</p>
              <div className="mt-5 flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary to-accent grid place-items-center text-primary-foreground text-sm font-bold">
                  {t.name.charAt(0)}
                </div>
                <div>
                  <div className="text-sm font-semibold">{t.name}</div>
                  <div className="text-xs text-muted-foreground">{t.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Garantia */}
      <section className="max-w-5xl mx-auto px-4 py-16">
        <div className="card-premium rounded-3xl p-8 sm:p-10 text-center bg-gradient-to-br from-primary/10 to-accent/10 border-primary/30">
          <ShieldCheck className="h-12 w-12 text-primary mx-auto" />
          <h2 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight">Garantia incondicional de 7 dias</h2>
          <p className="text-muted-foreground mt-3 max-w-2xl mx-auto">
            Se em 7 dias você achar que a Nexora não é para você, devolvemos 100% do valor.
            Sem perguntas, sem burocracia.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 py-20">
        <div className="text-center mb-10">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Perguntas frequentes</h2>
        </div>
        <Accordion type="single" collapsible className="w-full">
          {faqs.map((f, i) => (
            <AccordionItem key={f.q} value={`i-${i}`}>
              <AccordionTrigger className="text-left">{f.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* CTA final */}
      <section className="max-w-6xl mx-auto px-4 pb-20">
        <div className="card-premium rounded-3xl p-10 sm:p-14 text-center bg-gradient-to-br from-primary/15 via-transparent to-accent/15 border-primary/30">
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
            Pronto para <span className="text-gradient">escalar</span>?
          </h2>
          <p className="text-muted-foreground mt-3 max-w-xl mx-auto">
            Junte-se aos milhares de negócios que já usam a Nexora todos os dias.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="glow-sm">
              <Link to="/auth">Criar minha conta grátis <ArrowRight className="h-4 w-4 ml-1" /></Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-4 w-4 mr-1" /> Falar com o time
              </a>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-border/40 py-8">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <div>© {new Date().getFullYear()} Nexora. Todos os direitos reservados.</div>
          <div className="flex gap-4">
            <Link to="/auth" className="hover:text-foreground">Entrar</Link>
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">Contato</a>
          </div>
        </div>
      </footer>

      <WhatsAppButton />
    </div>
  );
}
