import { createFileRoute, Link } from '@tanstack/react-router'
import { Button } from "@/components/ui/button"
import { 
  Boxes, 
  ArrowRight, 
  Sparkles, 
  ShieldCheck, 
  Zap, 
  Layout, 
  Cpu, 
  ChevronRight,
  Database,
  Globe
} from "lucide-react"

export const Route = createFileRoute('/')({
  head: () => ({
    title: 'Nexora AI | Autonomous Product Operating System',
    meta: [
      { name: 'description', content: 'Nexora: O sistema operacional autônomo para o seu negócio. Gestão, finanças e IA em uma única plataforma premium.' },
      { property: 'og:title', content: 'Nexora AI | Autonomous Product Operating System' },
      { property: 'og:description', content: 'Gestão completa de finanças, projetos e automação com inteligência artificial de última geração.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' }
    ]
  }),
  component: LandingPage,
})

function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0B0B14] text-white selection:bg-primary/30 font-sans antialiased">
      {/* Background decoration */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-primary/10 blur-[120px] rounded-full opacity-50" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-blue-500/10 blur-[120px] rounded-full opacity-30" />
        <div className="absolute inset-0 bg-grid opacity-[0.02]" />
      </div>

      {/* Navigation */}
      <nav className="relative z-50 border-b border-white/5 bg-background/70 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground shadow-lg shadow-primary/20">
              <Boxes className="h-5 w-5" />
            </div>
            <span>Nexora</span>
          </div>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <a href="#recursos" className="hover:text-white transition-colors">Recursos</a>
            <a href="#tecnologia" className="hover:text-white transition-colors">Tecnologia</a>
            <Link to="/auth" className="hover:text-white transition-colors">Entrar</Link>
          </div>

          <Button asChild className="rounded-full px-6 shadow-xl shadow-primary/20 group">
            <Link to="/auth">
              Começar Agora
              <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </Button>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="relative z-10">
        <section className="pt-32 pb-20 px-6 text-center overflow-hidden">
          <div className="max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-8 duration-1000">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-medium mb-8">
              <Sparkles className="h-3 w-3" />
              NEXORA V37.1 FINAL | SYSTEM_SYNC = FULLY_SYNCHRONIZED
            </div>

            <h1 className="text-6xl md:text-8xl font-bold tracking-tighter mb-8 leading-[1.1] bg-clip-text text-transparent bg-gradient-to-b from-white to-white/60">
              O Sistema Operacional <br /> do seu Negócio
            </h1>

            <p className="text-lg md:text-xl text-slate-400 mb-12 max-w-2xl mx-auto leading-relaxed">
              Gestão de projetos, finanças com IA, agendamentos e automação em uma plataforma premium desenhada para escala.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button asChild size="lg" className="h-14 px-8 rounded-2xl text-lg font-semibold w-full sm:w-auto shadow-2xl shadow-primary/30">
                <Link to="/auth">Criar Conta Grátis</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-14 px-8 rounded-2xl text-lg font-semibold w-full sm:w-auto border-white/10 hover:bg-white/[0.05]">
                <a href="#recursos">Ver Recursos</a>
              </Button>
            </div>

            <div className="mt-24 relative">
              <div className="absolute inset-0 bg-primary/20 blur-[100px] -z-10 rounded-full scale-90 opacity-20" />
              <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-2 backdrop-blur-2xl shadow-2xl overflow-hidden aspect-video group">
                <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent opacity-60 z-10" />
                <div className="h-full w-full bg-slate-900/50 flex items-center justify-center relative">
                  <Cpu className="h-20 w-20 text-primary/20 animate-pulse" />
                  <div className="absolute bottom-8 left-8 z-20 text-left">
                    <div className="text-xs font-mono text-primary mb-1 uppercase tracking-widest">System Intelligence</div>
                    <div className="text-xl font-bold">Autonomia Completa</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="recursos" className="py-32 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-20">
              <h2 className="text-3xl md:text-5xl font-bold mb-6">Poder ilimitado em suas mãos</h2>
              <p className="text-slate-400 max-w-2xl mx-auto">
                Integramos todas as ferramentas necessárias para operar e escalar sua empresa digital com inteligência.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <FeatureCard 
                icon={Database} 
                title="Gestão Financeira" 
                desc="Controle total de fluxo de caixa, conciliação e projeções inteligentes via IA."
              />
              <FeatureCard 
                icon={Zap} 
                title="Automação n8n" 
                desc="Conecte centenas de aplicativos e crie fluxos que trabalham por você 24/7."
              />
              <FeatureCard 
                icon={Layout} 
                title="AI Builder" 
                desc="Materialize aplicações e sites institucionais completos em minutos, não semanas."
              />
              <FeatureCard 
                icon={ShieldCheck} 
                title="Segurança SaaS" 
                desc="Arquitetura Zero-Trust com isolamento de dados e auditoria contínua de RLS."
              />
              <FeatureCard 
                icon={Globe} 
                title="Multi-Tenant" 
                desc="Gerencie múltiplas operações e organizações a partir de um único comando central."
              />
              <FeatureCard 
                icon={Cpu} 
                title="Inteligência Nexora" 
                desc="O cérebro da plataforma que aprende com seu negócio e sugere melhorias."
              />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 py-20 px-6 bg-black/20">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-10">
          <div className="flex items-center gap-2 font-bold text-lg">
            <Boxes className="h-6 w-6 text-primary" />
            <span>Nexora AI</span>
          </div>
          
          <div className="text-sm text-slate-500 font-mono">
            V37_FINAL | SYSTEM_SYNC = FULLY_SYNCHRONIZED
          </div>

          <div className="flex gap-8 text-sm text-slate-400">
            <Link to="/auth" className="hover:text-white">Privacidade</Link>
            <Link to="/auth" className="hover:text-white">Termos</Link>
            <Link to="/auth" className="hover:text-white">Suporte</Link>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-10 text-center text-xs text-slate-600">
          © {new Date().getFullYear()} Nexora AI. Todos os direitos reservados.
        </div>
      </footer>
    </div>
  )
}

function FeatureCard({ icon: Icon, title, desc }: { icon: any, title: string, desc: string }) {
  return (
    <div className="group p-8 rounded-3xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-all duration-500 hover:-translate-y-1">
      <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-500">
        <Icon className="h-6 w-6 text-primary" />
      </div>
      <h3 className="text-xl font-bold mb-3">{title}</h3>
      <p className="text-slate-400 text-sm leading-relaxed mb-6">
        {desc}
      </p>
      <div className="flex items-center text-xs font-bold text-primary opacity-0 group-hover:opacity-100 transition-opacity translate-x-[-10px] group-hover:translate-x-0 transition-transform">
        Saiba mais <ChevronRight className="ml-1 h-3 w-3" />
      </div>
    </div>
  )
}
