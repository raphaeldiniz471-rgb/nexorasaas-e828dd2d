import { createFileRoute } from '@tanstack/react-router';
import { Toaster } from "@/components/ui/sonner";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute('/')({
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col font-sans selection:bg-primary/30">
      <Toaster position="top-center" />
      
      {/* Diagnóstico Overlay */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-background text-foreground relative overflow-hidden">
        
        {/* Background Decorative Elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-red-500/10 blur-[120px]" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-red-500/5 blur-[120px]" />
        </div>

        <div className="max-w-5xl w-full space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-1000 z-10">
          <div className="space-y-4">
            <h1 className="text-4xl md:text-6xl font-black tracking-tighter bg-gradient-to-b from-white to-zinc-500 bg-clip-text text-transparent uppercase">
              Nexora Universal Regression
            </h1>
            <div className="inline-flex items-center rounded-full border border-red-500/50 px-3 py-1 text-xs font-bold bg-red-500/10 text-red-500 uppercase tracking-widest animate-pulse">
              Atlas Regression Test Active
            </div>
          </div>

          <div className="grid gap-6 text-left border-2 border-red-500/30 rounded-2xl p-8 bg-black/80 backdrop-blur-xl shadow-[0_0_50px_rgba(239,68,68,0.15)] relative">
            <div className="absolute top-0 right-0 p-4 opacity-20">
              <span className="text-4xl font-black text-red-500">P0.5</span>
            </div>

            <div className="space-y-6 max-h-[65vh] overflow-y-auto pr-6 scrollbar-thin scrollbar-thumb-red-500/50 hover:scrollbar-thumb-red-500 transition-colors">
              <div className="border-l-4 border-red-500 pl-4 py-2">
                <h2 className="text-xl font-black text-white uppercase tracking-tight">TESTE DE REGRESSÃO UNIVERSAL — SAAS COMPLEXO DIFERENTE</h2>
                <p className="text-red-400 text-sm font-bold mt-1">Execute esta instrucao no projeto: ATLAS OPERATIONS OS</p>
              </div>

              <div className="grid md:grid-cols-2 gap-8 text-sm">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-zinc-100 font-bold uppercase text-xs tracking-widest mb-2 flex items-center gap-2">
                      <div className="w-1.5 h-1.5 bg-red-500 rounded-full" /> Conceito do Atlas
                    </h3>
                    <p className="text-zinc-400 leading-relaxed">
                      Plataforma de gestão de operações e logística. Foco em controle de pedidos, estoque real, entregas, fornecedores e chamados técnicos. Totalmente isolado do Nexus.
                    </p>
                  </div>

                  <div>
                    <h3 className="text-zinc-100 font-bold uppercase text-xs tracking-widest mb-2 flex items-center gap-2">
                      <div className="w-1.5 h-1.5 bg-red-500 rounded-full" /> Requisitos de Módulos
                    </h3>
                    <ul className="text-zinc-400 space-y-1 list-none">
                      <li>• Gestão de Pedidos (Cycle: Pending → Delivered)</li>
                      <li>• Controle de Estoque (Entradas/Saídas/Alertas)</li>
                      <li>• Logística de Entregas (Preparing → In Transit)</li>
                      <li>• Fornecedores & Equipe (Permissions/Roles)</li>
                      <li>• Chamados de Suporte (Open → Closed)</li>
                    </ul>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <h3 className="text-zinc-100 font-bold uppercase text-xs tracking-widest mb-2 flex items-center gap-2">
                      <div className="w-1.5 h-1.5 bg-red-500 rounded-full" /> Arquitetura & Gates
                    </h3>
                    <ul className="text-zinc-400 space-y-1 list-none">
                      <li>• Multi-tenant RLS Real (Isolamento Tenant A/B)</li>
                      <li>• Frontend Manifest exclusivo (Zero Nexus routes)</li>
                      <li>• Quality Gate: Premium Landing (Mockups reais)</li>
                      <li>• Official Composition & Delivery Gate Pass</li>
                    </ul>
                  </div>

                  <div className="p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
                    <p className="text-[10px] font-mono text-zinc-500 leading-tight italic">
                      "O objetivo é comprovar que a Nexora gera um SaaS complexo utilizando somente os requisitos do novo projeto, sem dependência de templates anteriores."
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-zinc-800/50">
                <h3 className="text-zinc-100 font-bold uppercase text-xs tracking-widest mb-3">Instruções de Execução Autônoma</h3>
                <div className="bg-zinc-900/30 p-4 rounded-xl font-mono text-[11px] text-zinc-300 grid grid-cols-2 md:grid-cols-4 gap-2 text-center">
                  <div className="border border-zinc-800 p-2 rounded">SPECIFICATION</div>
                  <div className="border border-zinc-800 p-2 rounded">DATABASE</div>
                  <div className="border border-zinc-800 p-2 rounded">BACKEND/RLS</div>
                  <div className="border border-zinc-800 p-2 rounded">FRONTEND</div>
                  <div className="border border-zinc-800 p-2 rounded">MANIFEST</div>
                  <div className="border border-zinc-800 p-2 rounded">QUALITY</div>
                  <div className="border border-zinc-800 p-2 rounded">COMPOSITION</div>
                  <div className="border border-zinc-800 p-2 rounded">DELIVERY</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <footer className="py-8 border-t bg-black">
        <div className="container px-4 text-center">
          <Link to="/auth" className="text-xs font-bold text-zinc-500 hover:text-red-500 transition-colors uppercase tracking-widest">
            Audit System Entry • Nível 5 Verified
          </Link>
        </div>
      </footer>
    </div>
  );
}
