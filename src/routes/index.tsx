import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { ArrowRight, Boxes, Check, Code2, Cpu, Database, FileText, Globe, Lock, Rocket, ShieldCheck, Workflow, Zap } from "lucide-react";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { LandingLeadForm } from "@/components/landing-lead-form";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Nexora — A infraestrutura definitiva para softwares empresariais" },
      { name: "description", content: "Nexora interpreta, modela e publica seu SaaS corporativo em produção: regras de negócio, banco, APIs e autenticação em uma release imutável." },
      { property: "og:title", content: "Nexora — Software empresarial inteligente" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function Landing() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Premium Hero */}
      <nav className="fixed top-0 w-full z-50 bg-black/50 backdrop-blur-md border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2">
            <img src="/lovable-uploads/fox-icon.png" className="w-8 h-8" alt="Nexora" />
            <span className="text-xl font-bold tracking-tight">Nexora</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/auth" className="text-sm text-gray-400 hover:text-white transition">Entrar</Link>
            <Button asChild className="rounded-full bg-white text-black hover:bg-white/90">
                <Link to="/auth">Começar Grátis</Link>
            </Button>
          </div>
        </div>
      </nav>

      <section className="pt-32 pb-20 px-5">
        <div className="mx-auto max-w-6xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 mb-8">
                <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-purple-500"></span>
                </span>
                <span className="text-xs uppercase tracking-widest text-purple-200">SaaS Arquitetura Inteligente</span>
            </div>
          <h1 className="text-6xl md:text-8xl font-black leading-none mb-8">
            Do pensamento <br /> à <span className="text-purple-500">produção.</span>
          </h1>
          <p className="text-xl text-gray-400 max-w-2xl mx-auto mb-10">
            A Nexora transforma regras de negócio em infraestrutura real: banco de dados, APIs, autenticação, runtime e releases versionadas.
          </p>
          <div className="flex gap-4 justify-center">
             <Button size="lg" className="rounded-full bg-purple-600 hover:bg-purple-700">Começar agora <ArrowRight className="ml-2 w-4 h-4" /></Button>
             <Button variant="outline" size="lg" className="rounded-full bg-transparent border-white/20 hover:bg-white/10">Ver como funciona</Button>
          </div>
        </div>
      </section>

      {/* Stats - Real Data Placeholder */}
      <section className="py-20 border-t border-white/10 bg-white/5">
        <div className="mx-auto max-w-5xl px-5 grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
                { label: "Projetos", val: "0+" },
                { label: "Usuários", val: "0+" },
                { label: "Publicações", val: "0+" },
                { label: "Performance", val: "12m" }
            ].map(s => (
                <div key={s.label} className="text-center">
                    <div className="text-4xl font-bold mb-1 text-white">{s.val}</div>
                    <div className="text-sm text-gray-500 uppercase tracking-wide">{s.label}</div>
                </div>
            ))}
        </div>
      </section>
      
      {/* Placeholder Footer */}
      <footer className="border-t border-white/10 py-12 text-center text-gray-500">
        Nexora © 2026. Todos os direitos reservados.
      </footer>
    </div>
  );
}
