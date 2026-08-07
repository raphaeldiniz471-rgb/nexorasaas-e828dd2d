import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowRight, Play, Check, Rocket, TrendingUp, Layers, Clock, User, Briefcase, FileText, Smile,
  Globe, MessageSquare, Sparkles, Pencil, Folder, Users, Zap, Twitter, Linkedin, Youtube, Instagram, Moon, ChevronDown,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { FOX_URL, FOX_ICON_URL } from "@/lib/brand";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Nexora — Crie seu Site ou SaaS com IA em minutos" },
      { name: "description", content: "A Nexora cria sites, landing pages e SaaS completos com inteligência artificial. Descreva sua ideia e publique em 1 clique, sem programar." },
      { property: "og:title", content: "Nexora — Crie seu Site ou SaaS com IA" },
      { property: "og:description", content: "Projetos completos criados por IA: estrutura, páginas, textos e design gerados automaticamente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const NAV = [
  { label: "Recursos", href: "#recursos" },
  { label: "Templates", href: "#templates" },
  { label: "Preços", href: "#precos" },
  { label: "Blog", href: "#blog" },
  { label: "Contato", href: "#contato" },
];

const BENEFITS_BIZ = [
  { icon: Rocket, title: "Lance seu negócio", desc: "Crie seu site ou SaaS e coloque sua ideia no ar em minutos." },
  { icon: TrendingUp, title: "Venda mais", desc: "Landing pages otimizadas para gerar leads e aumentar conversões." },
  { icon: Layers, title: "Escale sem limites", desc: "Infraestrutura robusta para acompanhar o crescimento do seu negócio." },
  { icon: Clock, title: "Economize tempo", desc: "Reduza semanas de trabalho para minutos com a ajuda da IA." },
];

const BENEFITS_ALL = [
  { icon: User, title: "Sites pessoais", desc: "Crie sites, portfólios e currículos online de forma profissional." },
  { icon: Briefcase, title: "Divulgue seus serviços", desc: "Página profissional para apresentar seu trabalho e atrair clientes." },
  { icon: FileText, title: "Blogs e conteúdo", desc: "Compartilhe suas ideias e construa sua presença na internet." },
  { icon: Smile, title: "Sem complicação", desc: "Interface intuitiva para qualquer pessoa, mesmo sem experiência." },
];

const TECHS = ["SUPABASE", "VITE", "TAILWIND CSS", "REACT", "STRIPE", "RESEND", "CLOUDFLARE"];

const STEPS = [
  { icon: Layers, title: "Escolha o tipo do projeto", desc: "Selecione o que deseja criar: site, SaaS, landing page e muito mais." },
  { icon: MessageSquare, title: "Converse com a IA", desc: "Responda algumas perguntas sobre sua ideia e seus objetivos. A IA entende tudo." },
  { icon: Sparkles, title: "A IA cria tudo", desc: "Em segundos, sua estrutura, páginas, textos e design são gerados automaticamente." },
  { icon: Pencil, title: "Edite do seu jeito", desc: "Use o editor visual para ajustar cores, textos, imagens e componentes." },
  { icon: Globe, title: "Publique em 1 clique", desc: "Conecte seu domínio e publique seu projeto para o mundo." },
];

const TEMPLATES = ["Agência Digital", "SaaS Financeiro", "Portfólio Pessoal", "Landing Page", "Blog Pessoal"];

function Landing() {
  const { data: stats } = useQuery({
    queryKey: ["landing-stats"],
    queryFn: async () => {
      const [p, u, s] = await Promise.all([
        supabase.from("ai_builder_projects").select("*", { count: "exact", head: true }),
        supabase.from("profiles").select("*", { count: "exact", head: true }),
        supabase.from("published_sites").select("*", { count: "exact", head: true }),
      ]);
      return { projects: p.count ?? 0, users: u.count ?? 0, sites: s.count ?? 0 };
    },
    staleTime: 60_000,
  });

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#050308] text-white antialiased">
      {/* NAVBAR */}
      <nav className="fixed top-0 z-50 w-full border-b border-white/5 bg-[#050308]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <img src={FOX_ICON_URL} alt="Nexora" width={32} height={32} className="h-8 w-8 object-contain" />
            <span className="text-lg font-black tracking-[0.15em]">NEXORA</span>
          </Link>
          <div className="hidden items-center gap-7 lg:flex">
            {NAV.map((n) => (
              <a key={n.label} href={n.href} className="text-sm text-white/60 transition hover:text-white">{n.label}</a>
            ))}
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button className="hidden items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-white/60 hover:text-white sm:flex">
              <Globe className="h-4 w-4" /> PT <ChevronDown className="h-3 w-3" />
            </button>
            <button className="hidden h-8 w-14 items-center rounded-full border border-white/10 bg-white/5 px-1 sm:flex" aria-label="Tema">
              <Moon className="h-3.5 w-3.5 text-white/50" />
              <span className="ml-auto h-6 w-6 rounded-full bg-white" />
            </button>
            <Link to="/auth" className="hidden rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold text-white/80 transition hover:bg-white/5 sm:block">Login</Link>
            <Link to="/auth" className="hidden rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold text-white/80 transition hover:bg-white/5 md:block">Criar conta</Link>
            <Button asChild className="rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 text-sm font-bold shadow-[0_0_30px_-6px_rgba(139,92,246,0.8)] hover:opacity-90">
              <Link to="/auth">Criar Meu Projeto</Link>
            </Button>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="relative overflow-hidden px-4 pb-16 pt-28 sm:px-6 lg:pt-36">
        <div className="pointer-events-none absolute -top-40 right-0 h-[600px] w-[600px] rounded-full bg-violet-700/20 blur-[140px]" />
        <div className="pointer-events-none absolute -left-40 top-40 h-[420px] w-[420px] rounded-full bg-fuchsia-700/10 blur-[140px]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs text-white/70 backdrop-blur">
              🚀 Plataforma de criação de projetos com IA
            </div>
            <h1 className="text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
              Crie seu Site ou<br />SaaS com <span className="text-violet-400">IA.</span><br />
              <span className="bg-gradient-to-r from-fuchsia-400 to-violet-400 bg-clip-text text-transparent">Em minutos.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base text-white/55 sm:text-lg">
              A Nexora cria projetos completos com inteligência artificial. Você apenas descreve sua ideia e nós fazemos o resto.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-7 text-base font-bold shadow-[0_0_50px_-10px_rgba(168,85,247,0.9)] hover:opacity-90">
                <Link to="/auth">Criar Meu Projeto Grátis <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-xl border-white/15 bg-white/5 px-7 text-base font-semibold text-white hover:bg-white/10">
                <a href="#como-funciona"><Play className="mr-2 h-4 w-4" /> Ver Demonstração</a>
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-xs text-white/50 sm:text-sm">
              {["Sem programação", "Publicação em 1 clique", "IA integrada", "Hospedagem incluída"].map((f) => (
                <span key={f} className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-violet-400" />{f}</span>
              ))}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8 }} className="relative">
            <div className="pointer-events-none absolute inset-0 rounded-[40px] bg-violet-600/20 blur-[100px]" />
            <img src={FOX_URL} alt="Raposa Nexora" width={1024} height={1280}
              className="relative z-10 mx-auto w-[62%] max-w-[340px] drop-shadow-[0_0_80px_rgba(168,85,247,0.55)] lg:absolute lg:-left-6 lg:top-6 lg:w-[46%]" />
            <div className="relative z-20 overflow-hidden rounded-2xl border border-white/10 bg-[#0b0714]/90 p-3 shadow-2xl backdrop-blur-xl lg:ml-24">
              <div className="mb-3 flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
              </div>
              <div className="rounded-xl border border-white/5 bg-black/40 p-4">
                <div className="text-sm font-bold">Olá, criador 👋</div>
                <div className="text-[11px] text-white/40">Bem-vindo ao seu painel Nexora</div>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { l: "Projetos", v: stats?.projects ?? 0 },
                    { l: "Sites publicados", v: stats?.sites ?? 0 },
                    { l: "Usuários", v: stats?.users ?? 0 },
                    { l: "Uptime", v: "100%" },
                  ].map((k) => (
                    <div key={k.l} className="rounded-lg border border-white/5 bg-white/5 p-2.5">
                      <div className="text-[9px] uppercase tracking-wider text-white/40">{k.l}</div>
                      <div className="text-lg font-black text-violet-300">{k.v}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 space-y-2">
                  {["Gerando estrutura do site", "Criando páginas", "Adicionando componentes", "Finalizando projeto"].map((s) => (
                    <div key={s} className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-3 py-2 text-[11px] text-white/60">
                      <Check className="h-3.5 w-3.5 text-violet-400" />{s}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* STATS */}
        <div className="relative mx-auto mt-14 max-w-6xl rounded-2xl border border-white/8 bg-white/[0.03] p-6 backdrop-blur-xl sm:p-8">
          <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
            {[
              { icon: Folder, v: stats?.projects ?? 0, l: "Projetos criados" },
              { icon: Users, v: stats?.users ?? 0, l: "Usuários ativos" },
              { icon: Globe, v: stats?.sites ?? 0, l: "Sites publicados" },
              { icon: Clock, v: "1 min", l: "Tempo médio de criação" },
            ].map((s) => (
              <div key={s.l} className="flex items-center gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-violet-500/20 bg-violet-500/10 text-violet-300">
                  <s.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-2xl font-black leading-none">{s.v}</div>
                  <div className="truncate text-xs text-white/45">{s.l}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-4 text-center text-[11px] text-white/35">Dados em tempo real do nosso sistema</p>
      </section>

      {/* BENEFÍCIOS */}
      <section id="recursos" className="px-4 py-16 sm:px-6">
        <h2 className="text-center text-2xl font-black sm:text-4xl">
          Tudo o que você precisa para <span className="bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">criar e crescer online</span>
        </h2>
        <div className="mx-auto mt-12 grid max-w-7xl gap-10 lg:grid-cols-2">
          {[
            { title: "Para Empreendedores", sub: "Lance, valide e escale seu negócio mais rápido", items: BENEFITS_BIZ },
            { title: "Para Todos", sub: "Crie seu projeto pessoal ou profissional com facilidade", items: BENEFITS_ALL },
          ].map((group) => (
            <div key={group.title}>
              <h3 className="text-center text-lg font-bold text-violet-300">{group.title}</h3>
              <p className="mb-6 text-center text-xs text-white/40">{group.sub}</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {group.items.map((b) => (
                  <motion.div key={b.title} whileHover={{ y: -4 }}
                    className="rounded-2xl border border-white/8 bg-white/[0.03] p-4 transition hover:border-violet-500/40 hover:bg-violet-500/[0.06]">
                    <b.icon className="mb-3 h-7 w-7 text-violet-400" />
                    <div className="text-sm font-bold">{b.title}</div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-white/45">{b.desc}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* TECNOLOGIAS */}
      <section className="px-4 py-10 sm:px-6">
        <p className="mb-6 text-center text-xs text-white/40">Tecnologia de ponta para projetos profissionais</p>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-4">
          {TECHS.map((tech) => (
            <div key={tech} className="flex items-center gap-2 text-xs font-bold tracking-widest text-white/55">
              <Zap className="h-4 w-4 text-violet-400" /> {tech}
            </div>
          ))}
        </div>
      </section>

      {/* COMO FUNCIONA */}
      <section id="como-funciona" className="px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-7xl rounded-3xl border border-white/8 bg-white/[0.02] p-6 sm:p-10">
          <h2 className="mb-12 text-center text-2xl font-black sm:text-3xl">Como funciona</h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((s, i) => (
              <div key={s.title} className="text-center">
                <div className="mb-4 flex items-center justify-center gap-3">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-violet-600 text-xs font-black">{i + 1}</span>
                  <span className="grid h-14 w-14 place-items-center rounded-2xl border border-violet-500/20 bg-violet-500/10 text-violet-300">
                    <s.icon className="h-6 w-6" />
                  </span>
                </div>
                <div className="text-sm font-bold">{s.title}</div>
                <p className="mt-2 text-[11px] leading-relaxed text-white/45">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TEMPLATES */}
      <section id="templates" className="px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-7xl rounded-3xl border border-white/8 bg-white/[0.02] p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-black sm:text-2xl">Templates profissionais prontos para usar</h2>
            <Link to="/auth" className="text-xs font-semibold text-violet-300 hover:text-violet-200">Ver todos os templates →</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {TEMPLATES.map((t, i) => (
              <motion.div key={t} whileHover={{ y: -6 }} className="overflow-hidden rounded-2xl border border-white/8 bg-white/[0.03]">
                <div className={`aspect-[16/10] bg-gradient-to-br ${i % 2 ? "from-violet-600/25 to-fuchsia-600/10" : "from-indigo-600/20 to-violet-900/20"} grid place-items-center`}>
                  <img src={FOX_ICON_URL} alt="" loading="lazy" width={48} height={48} className="h-12 w-12 opacity-40" />
                </div>
                <div className="flex items-center gap-2 px-3 py-2.5 text-xs font-semibold text-white/70">
                  <Globe className="h-3.5 w-3.5 text-violet-400" /> {t}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA FINAL */}
      <section id="precos" className="px-4 py-16 sm:px-6">
        <div className="relative mx-auto grid max-w-7xl items-center gap-8 overflow-hidden rounded-3xl border border-violet-500/20 bg-gradient-to-r from-[#12081f] to-[#1b0b2e] p-8 sm:p-12 lg:grid-cols-2">
          <div className="pointer-events-none absolute -right-10 -top-20 h-[400px] w-[400px] rounded-full bg-violet-600/20 blur-[120px]" />
          <div className="relative z-10">
            <h2 className="text-3xl font-black leading-tight sm:text-4xl">Pronto para criar<br />seu próximo projeto?</h2>
            <p className="mt-4 max-w-md text-sm text-white/55">Junte-se a milhares de pessoas que já estão transformando ideias em realidade com a Nexora.</p>
            <div className="mt-7 flex flex-wrap items-center gap-6">
              <Button asChild size="lg" className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-7 font-bold shadow-[0_0_50px_-10px_rgba(168,85,247,0.9)] hover:opacity-90">
                <Link to="/auth">Começar Gratuitamente <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
              <ul className="space-y-1.5 text-xs text-white/55">
                {["Não precisa de cartão", "Configuração em 1 minuto", "Cancele quando quiser"].map((i) => (
                  <li key={i} className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-violet-400" />{i}</li>
                ))}
              </ul>
            </div>
          </div>
          <img src={FOX_URL} alt="" loading="lazy" width={1024} height={1280}
            className="relative z-10 mx-auto w-[55%] max-w-[300px] drop-shadow-[0_0_70px_rgba(168,85,247,0.5)]" />
        </div>
      </section>

      {/* FOOTER */}
      <footer id="contato" className="border-t border-white/8 px-4 py-12 sm:px-6">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2.5">
              <img src={FOX_ICON_URL} alt="Nexora" loading="lazy" width={32} height={32} className="h-8 w-8" />
              <span className="text-lg font-black tracking-[0.15em]">NEXORA</span>
            </div>
            <p className="mt-3 max-w-xs text-xs text-white/45">A plataforma de IA que cria sites, SaaS e landing pages completos para você.</p>
            <div className="mt-5 flex gap-3">
              {[Twitter, Linkedin, Youtube, Instagram].map((I, i) => (
                <span key={i} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/60">
                  <I className="h-4 w-4" />
                </span>
              ))}
            </div>
          </div>
          {[
            { t: "Produto", l: ["Recursos", "Templates", "Preços", "IA"] },
            { t: "Empresa", l: ["Sobre nós", "Blog", "Carreiras", "Contato"] },
            { t: "Suporte", l: ["Central de Ajuda", "Documentação", "Status", "API"] },
            { t: "Legal", l: ["Termos de Uso", "Privacidade", "Cookies", "Licenças"] },
          ].map((col) => (
            <div key={col.t}>
              <div className="mb-3 text-sm font-bold">{col.t}</div>
              <ul className="space-y-2 text-xs text-white/45">
                {col.l.map((i) => <li key={i} className="transition hover:text-white/80">{i}</li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className="mx-auto mt-10 flex max-w-7xl flex-col gap-3 border-t border-white/5 pt-6 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} Nexora. Todos os direitos reservados.</span>
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Todos os sistemas operacionais
          </span>
        </div>
      </footer>
    </div>
  );
}
