import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Sparkles, Wallet, FolderKanban, BarChart3, GraduationCap, Bot,
  ArrowRight, Check, ShieldCheck, MessageCircle,
} from "lucide-react";
import { WhatsAppButton } from "@/components/whatsapp-button";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Nexora — Plataforma SaaS de Gestão, Finanças e IA para Negócios" },
      { name: "description", content: "Nexora é o sistema operacional do seu negócio: gestão de projetos, finanças com IA, agendamentos, cursos e automação — tudo em uma plataforma premium." },
      { property: "og:title", content: "Nexora — Plataforma SaaS para Negócios Digitais" },
      { property: "og:description", content: "Gestão completa de finanças, projetos, cursos e IA em um só lugar." },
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
    <div className="min-h-screen bg-background text-foreground bg-radial-glow">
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
            <Button asChild variant="ghost"><Link to="/auth">Entrar</Link></Button>
            <Button asChild><Link to="/auth">Começar grátis</Link></Button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative max-w-7xl mx-auto px-4 pt-16 sm:pt-24 pb-12 sm:pb-20 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/40 px-3 py-1 text-xs text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
          Plataforma all-in-one para negócios digitais
        </div>
        <h1 className="mt-6 text-4xl sm:text-5xl md:text-7xl font-bold tracking-tight text-gradient leading-[1.05]">
          O sistema operacional<br />do seu negócio
        </h1>
        <p className="mt-6 max-w-2xl mx-auto text-lg text-muted-foreground">
          Finanças com IA, gestão de projetos, agendamentos, cursos e automação.
          Tudo em um único painel — com a sofisticação que sua marca merece.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" className="glow-sm">
            <Link to="/auth">Começar agora <ArrowRight className="h-4 w-4 ml-1" /></Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a
              href="https://wa.me/5521997002538?text=Olá,%20vim%20pela%20Nexora%20e%20quero%20agendar%20uma%20avaliação."
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="h-4 w-4 mr-1" /> Agendar avaliação
            </a>
          </Button>
        </div>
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

      <footer className="border-t border-border/40 py-8 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Nexora. Todos os direitos reservados.
      </footer>

      <WhatsAppButton />
    </div>
  );
}
