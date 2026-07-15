import { Link } from "@tanstack/react-router";
import { Brain, Globe, Palette, Film, Megaphone, ArrowRight, Sparkles } from "lucide-react";

const CARDS = [
  { icon: Brain, title: "Criar um SaaS", desc: "Plataforma completa com painel, auth e dados.", to: "/ai-builder", hint: "saas", gradient: "from-violet-500/20 to-fuchsia-500/10", ring: "text-violet-300" },
  { icon: Globe, title: "Criar um Site", desc: "Landing ou institucional em segundos.", to: "/ai-builder", hint: "site", gradient: "from-sky-500/20 to-cyan-500/10", ring: "text-sky-300" },
  { icon: Palette, title: "Criar Criativos", desc: "Imagens e copy prontos para anúncios.", to: "/criativos", hint: "creative", gradient: "from-amber-500/20 to-rose-500/10", ring: "text-amber-300" },
  { icon: Film, title: "Criar Vídeos", desc: "Roteiro + vídeo curto para redes.", to: "/criativos", hint: "video", gradient: "from-emerald-500/20 to-teal-500/10", ring: "text-emerald-300" },
  { icon: Megaphone, title: "Criar Campanha", desc: "Estratégia, criativos e páginas.", to: "/criativos", hint: "campaign", gradient: "from-pink-500/20 to-violet-500/10", ring: "text-pink-300" },
] as const;

export function AhaMomentPanel({ name }: { name?: string }) {
  return (
    <section className="rounded-3xl border border-violet-500/20 bg-gradient-to-br from-violet-950/40 via-background to-background p-6 sm:p-8 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-violet-600/20 blur-[100px]" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-sky-500/10 blur-[100px]" />

      <div className="relative">
        <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-[11px] text-violet-200">
          <Sparkles className="h-3 w-3" /> Seu primeiro projeto está a 60 segundos de distância
        </div>
        <h2 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight">
          O que você quer criar {name ? `hoje, ${name}` : "hoje"}?
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Escolha um caminho. A Nexora ativa os especialistas certos e entrega a primeira versão em minutos.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {CARDS.map((c) => (
            <Link
              key={c.title}
              to={c.to}
              search={{ intent: c.hint } as never}
              className={`group relative rounded-2xl border border-border/60 bg-gradient-to-br ${c.gradient} p-4 hover:border-violet-500/40 transition-all hover:-translate-y-0.5`}
            >
              <div className={`h-9 w-9 rounded-lg grid place-items-center bg-background/60 ${c.ring} mb-3`}>
                <c.icon className="h-4 w-4" />
              </div>
              <div className="font-semibold text-sm">{c.title}</div>
              <div className="text-xs text-muted-foreground mt-1 leading-relaxed">{c.desc}</div>
              <ArrowRight className="h-4 w-4 mt-3 opacity-40 group-hover:opacity-100 group-hover:translate-x-1 transition" />
            </Link>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
          <span className="px-2 py-1 rounded-md bg-white/[0.03] border border-white/5">🧠 Project Creator</span>
          <span className="px-2 py-1 rounded-md bg-white/[0.03] border border-white/5">🎨 Creative Brain</span>
          <span className="px-2 py-1 rounded-md bg-white/[0.03] border border-white/5">📈 Marketing Brain</span>
          <span className="px-2 py-1 rounded-md bg-white/[0.03] border border-white/5">💻 Site Builder</span>
          <span className="px-2 py-1 rounded-md bg-white/[0.03] border border-white/5">🎬 Video Engine</span>
        </div>
      </div>
    </section>
  );
}
