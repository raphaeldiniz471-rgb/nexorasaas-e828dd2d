import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { LandingLeadForm } from "@/components/landing-lead-form";
import { 
  ArrowRight, 
  Sparkles, 
  Shield, 
  Zap, 
  CreditCard, 
  Globe, 
  Cpu, 
  Layout, 
  CheckCircle2,
  Lock,
  MessageSquare
} from "lucide-react";

export const Route = createFileRoute("/")({
  component: NexoraLanding,
  head: () => ({
    title: "Nexora — A Próxima Geração de SaaS com Inteligência Artificial",
    meta: [
      {
        name: "description",
        content: "Nexora é o sistema operacional para o seu negócio digital. Gestão de finanças, projetos, agendamentos e automação com IA em uma plataforma premium.",
      },
      { property: "og:title", content: "Nexora — A Próxima Geração de SaaS" },
      { property: "og:description", content: "Plataforma premium para gestão de negócios digitais com IA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function NexoraLanding() {
  return (
    <div className="min-h-screen bg-[#0B0B14] text-white selection:bg-violet-500/30">
      {/* Navbar */}
      <nav className="fixed top-0 w-full z-50 border-b border-white/5 bg-[#0B0B14]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 bg-gradient-to-br from-violet-500 to-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-violet-500/20">
              <Zap className="h-4 w-4 fill-white" />
            </div>
            <span className="text-xl font-bold tracking-tight">Nexora</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-gray-400">
            <a href="#solucoes" className="hover:text-white transition-colors">Soluções</a>
            <a href="#seguranca" className="hover:text-white transition-colors">Segurança</a>
            <a href="#precos" className="hover:text-white transition-colors">Preços</a>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/login" className="text-sm font-medium text-gray-400 hover:text-white transition-colors">Login</Link>
            <Button asChild size="sm" className="bg-violet-600 hover:bg-violet-700 text-white border-none glow-sm">
              <Link to="/signup">Começar grátis</Link>
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-4 overflow-hidden">
        {/* Background Gradients */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[800px] bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.08)_0,transparent_70%)] pointer-events-none" />
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-violet-600/10 blur-[120px] rounded-full" />
        <div className="absolute top-1/2 -left-24 w-72 h-72 bg-indigo-600/10 blur-[100px] rounded-full" />

        <div className="max-w-5xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-violet-500/20 bg-violet-500/5 text-violet-300 text-xs font-medium mb-6 animate-fade-in">
            <Sparkles className="h-3 w-3" />
            <span>Nexora V37.1 Final — AI Engine Stable</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 bg-gradient-to-b from-white to-white/60 bg-clip-text text-transparent leading-[1.1]">
            O sistema operacional <br /> para o seu negócio digital
          </h1>
          
          <p className="text-lg md:text-xl text-gray-400 max-w-2xl mx-auto mb-10 leading-relaxed">
            Elimine a fragmentação. Nexora centraliza finanças, projetos, agendamentos e automação em uma interface premium movida por Inteligência Artificial.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
            <Button asChild size="lg" className="h-14 px-8 bg-violet-600 hover:bg-violet-700 text-lg glow-md w-full sm:w-auto">
              <Link to="/signup">
                Criar conta grátis
                <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" className="h-14 px-8 border-white/10 bg-white/5 hover:bg-white/10 text-lg w-full sm:w-auto">
              Ver demonstração
            </Button>
          </div>

          <div className="mt-8">
            <LandingLeadForm />
          </div>
        </div>
      </section>

      {/* Grid Features */}
      <section id="solucoes" className="py-24 px-4 bg-[#0B0B14]">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Arquitetura Unificada</h2>
            <p className="text-gray-400 max-w-2xl mx-auto">Tudo o que você precisa para gerir e escalar sua operação, sem complicação.</p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-6">
            <FeatureCard 
              icon={CreditCard}
              title="Finanças Inteligentes"
              description="Controle de fluxo de caixa, DRE automatizado e integração bancária com conciliação por IA."
            />
            <FeatureCard 
              icon={Layout}
              title="Gestão de Projetos"
              description="Kanban, cronogramas e atribuição de tarefas com interface otimizada para produtividade."
            />
            <FeatureCard 
              icon={Globe}
              title="Site Builder V37"
              description="Criação autônoma de websites e landing pages premium com consciência contextual de nicho."
            />
            <FeatureCard 
              icon={Cpu}
              title="Nexora AI Brain"
              description="Assistente integrado que entende seu negócio e sugere automações e otimizações de custos."
            />
            <FeatureCard 
              icon={Lock}
              title="Privacidade Zero-Trust"
              description="Seus dados são protegidos por criptografia de ponta a ponta e isolamento total de tenant."
            />
            <FeatureCard 
              icon={MessageSquare}
              title="Canais de Atendimento"
              description="Integração nativa com WhatsApp e CRM para não perder nenhum lead ou oportunidade."
            />
          </div>
        </div>
      </section>

      {/* Social Proof / Stats */}
      <section className="py-20 border-y border-white/5 bg-white/[0.02]">
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-8">
          <StatItem label="Empresas Ativas" value="+2.500" />
          <StatItem label="Transações Mensais" value="R$ 15M+" />
          <StatItem label="Projetos Criados" value="+12.000" />
          <StatItem label="Tempo de Setup" value="< 5 min" />
        </div>
      </section>

      {/* Security Focus */}
      <section id="seguranca" className="py-24 px-4 bg-gradient-to-b from-[#0B0B14] to-[#0D0D18]">
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-16 items-center">
          <div>
            <div className="h-12 w-12 bg-emerald-500/10 rounded-xl flex items-center justify-center mb-6 text-emerald-400">
              <Shield className="h-6 w-6" />
            </div>
            <h2 className="text-4xl font-bold mb-6">Segurança a nível bancário para seus dados</h2>
            <div className="space-y-4">
              <SecurityItem text="Isolamento de dados via Row-Level Security (RLS) avançado" />
              <SecurityItem text="Certificação de Auditoria Forense V37 — NEXORA_STABLE" />
              <SecurityItem text="Backup automático geo-redundante e criptografado" />
              <SecurityItem text="Conformidade total com LGPD e padrões Zero-Trust" />
            </div>
          </div>
          <div className="relative">
             <div className="aspect-square rounded-3xl bg-violet-600/5 border border-white/5 p-8 flex flex-col justify-center gap-6 overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.1),transparent)]" />
                <div className="h-2 w-3/4 bg-white/5 rounded-full" />
                <div className="h-2 w-1/2 bg-white/5 rounded-full" />
                <div className="h-2 w-2/3 bg-white/5 rounded-full" />
                <div className="h-2 w-1/2 bg-white/5 rounded-full" />
                <div className="h-2 w-3/4 bg-white/5 rounded-full" />
             </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-white/5 px-4 bg-[#0B0B14]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 bg-violet-600 rounded flex items-center justify-center">
              <Zap className="h-3 w-3 fill-white" />
            </div>
            <span className="text-lg font-bold">Nexora</span>
          </div>
          <p className="text-gray-500 text-sm">© 2026 Nexora SaaS Operating System. Todos os direitos reservados.</p>
          <div className="flex items-center gap-6 text-gray-500 text-sm">
            <a href="#" className="hover:text-white transition-colors">Termos</a>
            <a href="#" className="hover:text-white transition-colors">Privacidade</a>
            <a href="mailto:contato@mynexora.org" className="hover:text-white transition-colors">Suporte</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon: Icon, title, description }: { icon: any, title: string, description: string }) {
  return (
    <div className="group p-8 rounded-2xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.05] hover:border-violet-500/20 transition-all duration-300">
      <div className="h-12 w-12 bg-violet-500/10 rounded-xl flex items-center justify-center mb-6 text-violet-400 group-hover:scale-110 transition-transform duration-300">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-xl font-semibold mb-3">{title}</h3>
      <p className="text-gray-400 text-sm leading-relaxed">{description}</p>
    </div>
  );
}

function StatItem({ label, value }: { label: string, value: string }) {
  return (
    <div className="text-center">
      <div className="text-3xl font-bold mb-1 tracking-tight text-white">{value}</div>
      <div className="text-xs text-gray-500 uppercase tracking-widest font-medium">{label}</div>
    </div>
  );
}

function SecurityItem({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-5 w-5 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0">
        <CheckCircle2 className="h-3 w-3" />
      </div>
      <span className="text-gray-300 text-sm">{text}</span>
    </div>
  );
}
