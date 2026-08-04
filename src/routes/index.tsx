import { createFileRoute, Link } from '@tanstack/react-router';
import { Boxes, ArrowRight, Sparkles, Rocket, Zap, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute('/')({
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground">
      {/* Background Decor */}
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-[0.05]" />
      <div className="pointer-events-none absolute inset-0 bg-radial-glow" />
      <div className="pointer-events-none absolute top-1/4 -left-32 h-[420px] w-[420px] rounded-full bg-primary/15 blur-[120px]" />
      
      {/* Nav */}
      <nav className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-8">
        <div className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary">
            <Boxes className="h-5 w-5 text-primary-foreground" />
          </span>
          Nexora
        </div>
        <div className="flex items-center gap-4">
          <Button variant="ghost" asChild>
            <Link to="/auth">Entrar</Link>
          </Button>
          <Button asChild className="rounded-full shadow-lg glow-sm">
            <Link to="/auth">Começar Agora</Link>
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <main className="relative z-10 mx-auto max-w-5xl px-6 pt-20 pb-32 text-center sm:pt-32">
        <div className="animate-float-up flex justify-center mb-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium backdrop-blur-md">
            <Sparkles className="h-3 w-3 text-primary animate-pulse-glow" />
            <span className="text-muted-foreground">Nexora 2.0 Engine Soberana</span>
          </div>
        </div>

        <h1 className="animate-float-up text-5xl font-black tracking-tighter text-gradient sm:text-7xl md:text-8xl">
          CONSTRUA O FUTURO <br className="hidden sm:block" />
          DO SEU NEGÓCIO.
        </h1>
        
        <p className="animate-float-up mx-auto mt-8 max-w-2xl text-lg text-muted-foreground sm:text-xl" style={{ animationDelay: '0.1s' }}>
          A plataforma tudo-em-um que utiliza inteligência nativa para materializar suas ideias em SaaS, sites e sistemas complexos em segundos.
        </p>

        <div className="animate-float-up mt-12 flex flex-col items-center justify-center gap-4 sm:flex-row" style={{ animationDelay: '0.2s' }}>
          <Button size="lg" asChild className="h-14 rounded-full px-10 text-lg font-bold shadow-2xl glow">
            <Link to="/auth" className="flex items-center gap-2">
              Criar Projeto Grátis <ArrowRight className="h-5 w-5" />
            </Link>
          </Button>
          <div className="flex items-center gap-8 mt-8 sm:mt-0 opacity-60 grayscale hover:grayscale-0 transition-all duration-500">
             <div className="flex items-center gap-2"><Rocket className="h-4 w-4" /><span className="text-sm font-semibold uppercase tracking-widest">SaaS</span></div>
             <div className="flex items-center gap-2"><Zap className="h-4 w-4" /><span className="text-sm font-semibold uppercase tracking-widest">Velocidade</span></div>
             <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /><span className="text-sm font-semibold uppercase tracking-widest">Soberania</span></div>
          </div>
        </div>
      </main>

      {/* Footer Mini */}
      <footer className="relative z-10 border-t border-white/5 py-12 px-6">
        <div className="mx-auto max-w-7xl flex flex-col md:flex-row justify-between items-center gap-6 text-sm text-muted-foreground">
          <p>© 2026 Nexora. Todos os direitos reservados.</p>
          <div className="flex gap-8">
            <a href="#" className="hover:text-foreground transition-colors">Termos</a>
            <a href="#" className="hover:text-foreground transition-colors">Privacidade</a>
            <a href="#" className="hover:text-foreground transition-colors">Contato</a>
          </div>
        </div>
      </footer>
    </div>
  );
}



