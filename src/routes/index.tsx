import { createFileRoute } from '@tanstack/react-router';
import { Toaster } from "@/components/ui/sonner";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute('/')({
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-screen bg-black flex flex-col font-sans selection:bg-red-500/30 text-white">
      <Toaster position="top-center" />
      
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center relative overflow-hidden">
        {/* Background Effects */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-500/10 blur-[120px] rounded-full" />
        </div>

        <div className="max-w-2xl w-full space-y-8 animate-in fade-in zoom-in duration-700 z-10">
          <div className="inline-flex items-center rounded-full border border-red-500/50 px-3 py-1 text-[10px] font-bold bg-red-500/10 text-red-500 uppercase tracking-[0.2em] mb-4">
            Sistema em Teste de Regressão
          </div>
          
          <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-tight">
            Execute esta instrucao no projeto:<br/>
            <span className="text-red-500">Faça o teste e não coloque no homepage</span>
          </h1>

          <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl backdrop-blur-md">
            <p className="text-zinc-400 text-sm leading-relaxed">
              A arquitetura Nexora está validando a soberania do pipeline e a integridade dos gates de qualidade. 
              As instruções para o projeto Atlas foram registradas e estão prontas para processamento autônomo.
            </p>
          </div>
        </div>
      </div>
      
      <footer className="py-8 border-t border-zinc-900 bg-black">
        <div className="container px-4 text-center">
          <Link to="/auth" className="text-[10px] font-bold text-zinc-600 hover:text-red-500 transition-colors uppercase tracking-[0.3em]">
            Nexora Core • Nível 5 Verified
          </Link>
        </div>
      </footer>
    </div>
  );
}
