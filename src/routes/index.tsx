/**
 * NEXORA AI BUILDER — V39_RUNTIME_VALIDATED | LAYOUT_ORGANIZATION_V41_2 | VISUAL_ARCHITECTURE_V42
 * 
 * Regra global: Sincronização atômica baseada em versão (Revision Lock).
 * 
 * STATUS: NEXORA_SYSTEM_VERSION = V39_RUNTIME_VALIDATED | INTENT_GATE_V39_2_ACTIVE (pedido explícito de site nunca abre entrevista de SaaS; só sinais reais de software) | SEMANTIC_INTERPRETER_V39_1_ACTIVE | INTENT_GATE_V39_3 (extração contextual, negação por cláusula, densidade = soft cap) | V9_VISUAL_RUNTIME_VALIDATION_ACTIVE (computed style auditor, runtime fingerprint, constraint validator, diversity honesto NOT_MEASURED, gate PASS/REPAIR/BLOCK na publicação) | V8_VISUAL_SOVEREIGNTY_ACTIVE | V7_CHAT_EDIT_SOVEREIGNTY_ACTIVE | V6_SEMANTIC_SEED_ACTIVE | CANONICAL_VISUAL_PLAN_ACTIVE | PROJECT_DESIGN_TOKENS_ACTIVE | AI_DESIGN_ENGINE_V1_ACTIVE (prompt = fonte de verdade, nicho ≠ template) | PROMPT_FIDELITY_GATE_ACTIVE (auto-repair) | PROMPT_TO_DESIGN_TRACEABILITY = PERSISTED | MEDIA_BANK = CURADORIA_DO_DONO (barbearia: cortes curados removidos) | SYSTEM_SYNC_STATUS = FULLY_SYNCHRONIZED | V37_FIDELITY_ENGINE_ACTIVE | V36_PRODUCT_EXPERIENCE_ACTIVE | V28_BLIND_HUMAN_REALITY_STABLE | RUNTIME_SECURE_V2 | LAYOUT_ORGANIZATION_V41_2_ACTIVE (títulos/subtítulos equilibrados em ~2 linhas, imagens editoriais distribuídas por todo o site, hero sem imagem) | VISUAL_ARCHITECTURE_ENGINE_V42_ACTIVE (PAGE_ARCHITECTURE planejada antes dos componentes: propósito por seção, narrativa por nicho, ritmo vertical, mídia com função, CTA por objetivo, responsivo por arquitetura, validação + reparo local; referências = princípios, nunca template) | HOMEPAGE_COPY_V2_INTENT_TO_EXECUTION
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { GlobalSettingsButton } from "@/components/global-settings-button";
import {
  ArrowRight, Sparkles, Workflow, Cpu, Rocket,
  FolderKanban, Layers, Users, Briefcase,
  ShieldCheck, Zap, Boxes, Plus, Globe, Repeat, TrendingUp,
} from "lucide-react";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { LandingLeadForm } from "@/components/landing-lead-form";
import nexoraLogo from "@/assets/nexora-logo.png.asset.json";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    title: "Nexora — Transforme suas ideias em soluções que trabalham por você",
    meta: [
      { name: "description", content: "A Nexora reúne criação, organização, automação e ferramentas inteligentes em um só lugar, para você tirar ideias do papel sem precisar dominar tecnologia." },
      { property: "og:title", content: "Nexora — Transforme intenção em execução" },
      { property: "og:description", content: "Crie, organize, automatize e execute seus projetos em uma única plataforma. Comece gratuitamente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Nexora — Transforme intenção em execução" },
      { name: "twitter:description", content: "Crie, organize, automatize e execute seus projetos em uma única plataforma." },
    ],
  }),
});

const NAV = ["Plataforma", "Recursos", "Soluções", "Preços", "Empresa", "Docs"];

const TRANSFORM = [
  { from: "Ideia", to: "Solução" },
  { from: "Necessidade", to: "Execução" },
  { from: "Tarefa repetitiva", to: "Automação" },
  { from: "Projeto", to: "Resultado" },
];

const EMPREENDEDOR = [
  "Crie sites e páginas profissionais.",
  "Transforme ideias em projetos e produtos digitais.",
  "Automatize tarefas e processos quando houver suporte para isso.",
  "Organize projetos e operações.",
  "Reduza a dependência de várias ferramentas.",
  "Tenha uma estrutura profissional mesmo começando sozinho.",
];

const PESSOAS = [
  "Transforme ideias em projetos reais.",
  "Use a Nexora para facilitar tarefas.",
  "Crie soluções para necessidades específicas.",
  "Organize projetos e informações.",
  "Automatize tarefas repetitivas quando houver suporte.",
  "Tenha uma forma mais simples de transformar intenção em ação.",
];

const CAPACIDADES = [
  { icon: Sparkles, t: "Criar", d: "Tire ideias do papel e transforme-as em experiências digitais." },
  { icon: FolderKanban, t: "Organizar", d: "Centralize seus projetos e mantenha tudo mais fácil de acompanhar." },
  { icon: Repeat, t: "Automatizar", d: "Reduza tarefas repetitivas e simplifique processos." },
  { icon: Globe, t: "Construir", d: "Transforme ideias em sites, páginas e aplicações." },
  { icon: TrendingUp, t: "Evoluir", d: "Comece com o que precisa hoje e aumente suas possibilidades conforme sua necessidade." },
];

const PUBLICO = [
  { icon: Rocket, t: "Empreendedores", d: "Transforme ideias em negócios, produtos e experiências digitais." },
  { icon: Layers, t: "Criadores", d: "Transforme conceitos em projetos reais com mais velocidade." },
  { icon: Briefcase, t: "Profissionais", d: "Ganhe produtividade e simplifique processos." },
  { icon: Users, t: "Pessoas comuns", d: "Use a Nexora para resolver necessidades, organizar projetos e transformar ideias em ação." },
];

const HOW = [
  { icon: Sparkles, t: "Você descreve", d: "a ideia ou necessidade" },
  { icon: Workflow, t: "A Nexora entende", d: "o que precisa ser feito" },
  { icon: Boxes, t: "A estrutura nasce", d: "pronta para uso" },
  { icon: Cpu, t: "A Nexora constrói", d: "com funcionamento real" },
  { icon: Rocket, t: "Você publica", d: "e coloca no ar" },
];

const FAQ = [
  { q: "Preciso saber programar para usar a Nexora?", a: "Não. Você descreve o que precisa e a Nexora cuida da construção, da estrutura e da publicação." },
  { q: "A Nexora serve para quem não tem empresa?", a: "Sim. A Nexora ajuda qualquer pessoa a transformar ideias em projetos reais, organizar informações e simplificar tarefas do dia a dia." },
  { q: "O que dá para criar na Nexora?", a: "Sites, páginas, projetos e aplicações, além da organização e do acompanhamento do que você já está tocando." },
  { q: "Os dados ficam isolados?", a: "Sim. Cada projeto roda com isolamento, políticas de acesso por perfil e separação entre ambientes." },
  { q: "Posso evoluir depois de publicar?", a: "Sim. Você continua ajustando pelo chat e cada mudança gera uma nova versão, com possibilidade de retorno." },
];

const Section = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <section className={`border-t border-border/50 ${className}`}>{children}</section>
);

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <nav className="sticky top-0 z-30 border-b border-border/50 bg-background/80 backdrop-blur">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-5 py-4 lg:grid-cols-[auto_auto_1fr_auto]">
          <div className="flex min-w-0 items-center gap-2">
            <img src={nexoraLogo.url} alt="Nexora" className="h-8 w-auto shrink-0 rounded-sm" />
            <span className="truncate text-lg font-semibold tracking-tight">Nexora</span>
          </div>
          <div className="flex shrink-0 items-center justify-center lg:justify-start">
            <GlobalSettingsButton align="left" />
          </div>
          <ul className="hidden items-center justify-center gap-8 lg:flex">
            {NAV.map((n) => (
              <li key={n} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                <a href="#plataforma">{n}</a>
              </li>
            ))}
          </ul>
          <div className="flex shrink-0 items-center gap-2">
            <Button asChild variant="ghost" size="sm"><Link to="/auth">Entrar</Link></Button>
            <Button asChild size="sm"><Link to="/auth">Começar grátis</Link></Button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section id="plataforma" className="bg-radial-glow overflow-hidden">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-center px-5 py-16 text-center lg:py-24">
          <div className="w-full max-w-3xl animate-in fade-in slide-in-from-bottom-8 duration-1000">
            <h1 className="mt-5 text-balance text-4xl font-bold leading-[1.12] tracking-tight sm:text-5xl lg:text-6xl">
              Transforme suas ideias em{" "}
              <span className="text-primary">soluções que trabalham por você.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground">
              A Nexora reúne criação, organização, automação e ferramentas inteligentes em um só lugar —
              para você tirar uma ideia do papel, simplificar sua rotina e fazer mais, sem precisar dominar tecnologia.
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg">
                <Link to="/auth">Começar gratuitamente <ArrowRight className="ml-1 h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#como-funciona">Ver como funciona</a>
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Comece grátis. Crie sua conta em poucos segundos.
            </p>
            <ul className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-3">
              {[
                { icon: Sparkles, t: "Sem complexidade técnica" },
                { icon: Zap, t: "Da ideia à execução" },
                { icon: Rocket, t: "Publicação em poucos passos" },
                { icon: ShieldCheck, t: "Estrutura profissional" },
              ].map((i) => (
                <li key={i.t} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <i.icon className="h-3.5 w-3.5 shrink-0 text-primary" /> {i.t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Problema */}
      <Section>
        <div className="mx-auto max-w-4xl px-5 py-16 lg:py-20">
          <h2 className="text-balance text-center text-2xl font-semibold tracking-tight sm:text-3xl">
            Quantas ferramentas você precisa para fazer tudo isso hoje?
          </h2>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {["Criação em um lugar.", "Organização em outro.", "Automação em outro.", "Projetos em outro."].map((t) => (
              <div key={t} className="rounded-xl border border-border/60 bg-card/40 p-5 text-sm text-muted-foreground">
                {t}
              </div>
            ))}
          </div>
          <p className="mx-auto mt-8 max-w-xl text-pretty text-center text-base leading-relaxed">
            A Nexora nasceu para diminuir essa complexidade e colocar mais possibilidades ao seu alcance em um único lugar.
          </p>
        </div>
      </Section>

      {/* Transformação */}
      <Section>
        <div className="mx-auto max-w-5xl px-5 py-16 lg:py-20">
          <h2 className="text-balance text-center text-2xl font-semibold tracking-tight sm:text-3xl">
            De “eu preciso de uma ferramenta para isso” para “a Nexora resolve isso”.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-pretty text-center text-sm text-muted-foreground">
            Você tem uma ideia, uma necessidade ou um projeto. A Nexora ajuda a transformar intenção em execução.
          </p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            {TRANSFORM.map((t) => (
              <div
                key={t.from}
                className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-border/60 bg-card/40 p-5"
              >
                <span className="text-pretty text-sm text-muted-foreground">{t.from}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="text-pretty text-right text-sm font-semibold">{t.to}</span>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* Como funciona */}
      <Section>
        <div id="como-funciona" className="mx-auto max-w-7xl px-5 py-16 lg:py-20">
          <h2 className="text-balance text-center text-2xl font-semibold tracking-tight sm:text-3xl">Como funciona</h2>
          <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {HOW.map((h) => (
              <li key={h.t} className="text-center">
                <span className="mx-auto grid h-10 w-10 place-items-center rounded-lg border border-border/60 bg-card/50">
                  <h.icon className="h-4 w-4 text-primary" />
                </span>
                <div className="mt-4 text-balance text-sm font-medium">{h.t}</div>
                <div className="mt-1 text-pretty text-xs text-muted-foreground">{h.d}</div>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      {/* Empreendedores + Pessoas comuns */}
      <Section>
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 lg:grid-cols-2 lg:py-20">
          <article className="rounded-2xl border border-border/60 bg-card/40 p-7">
            <h2 className="text-balance text-xl font-semibold tracking-tight sm:text-2xl">
              Para quem quer transformar ideias em negócios.
            </h2>
            <p className="mt-3 text-pretty text-sm leading-relaxed text-muted-foreground">
              A Nexora ajuda empreendedores a criar, estruturar e colocar projetos em prática com muito menos complexidade.
            </p>
            <ul className="mt-6 space-y-3">
              {EMPREENDEDOR.map((b) => (
                <li key={b} className="flex gap-2 text-pretty text-sm">
                  <Zap className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  {b}
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-2xl border border-border/60 bg-card/40 p-7">
            <h2 className="text-balance text-xl font-semibold tracking-tight sm:text-2xl">
              A Nexora também é para você.
            </h2>
            <p className="mt-3 text-pretty text-sm leading-relaxed text-muted-foreground">
              Você não precisa ser programador, empreendedor ou especialista em tecnologia para aproveitar a Nexora.
            </p>
            <ul className="mt-6 space-y-3">
              {PESSOAS.map((b) => (
                <li key={b} className="flex gap-2 text-pretty text-sm">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  {b}
                </li>
              ))}
            </ul>
          </article>
        </div>
      </Section>

      {/* Capacidades */}
      <Section>
        <div className="mx-auto max-w-7xl px-5 py-16 lg:py-20">
          <h2 className="text-balance text-center text-2xl font-semibold tracking-tight sm:text-3xl">
            Uma plataforma para criar, organizar e executar.
          </h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {CAPACIDADES.map((m) => (
              <article key={m.t} className="card-premium flex flex-col rounded-xl border border-border/50 bg-card/50 p-5">
                <m.icon className="h-5 w-5 text-primary" />
                <h3 className="mt-4 text-balance text-sm font-semibold">{m.t}</h3>
                <p className="mt-2 text-pretty text-xs leading-relaxed text-muted-foreground">{m.d}</p>
              </article>
            ))}
          </div>
        </div>
      </Section>

      {/* Público */}
      <Section>
        <div className="mx-auto max-w-7xl px-5 py-16 lg:py-20">
          <h2 className="text-balance text-center text-2xl font-semibold tracking-tight sm:text-3xl">
            A Nexora se adapta ao que você quer fazer.
          </h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PUBLICO.map((p) => (
              <article key={p.t} className="rounded-xl border border-border/50 bg-card/50 p-5">
                <p.icon className="h-5 w-5 text-primary" />
                <h3 className="mt-4 text-balance text-sm font-semibold">{p.t}</h3>
                <p className="mt-2 text-pretty text-xs leading-relaxed text-muted-foreground">{p.d}</p>
              </article>
            ))}
          </div>
        </div>
      </Section>

      {/* Proposta de valor */}
      <Section>
        <div className="mx-auto max-w-3xl px-5 py-16 text-center lg:py-20">
          <h2 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
            Menos ferramentas. Menos complexidade. Mais execução.
          </h2>
          <p className="mt-5 text-pretty text-base leading-relaxed text-muted-foreground">
            Em vez de espalhar seu trabalho por dezenas de ferramentas, a Nexora reúne mais possibilidades
            em uma experiência simples e inteligente.
          </p>
        </div>
      </Section>

      {/* Pro */}
      <Section>
        <div className="mx-auto max-w-3xl px-5 py-16 text-center lg:py-20">
          <h2 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
            Comece grátis. Evolua quando precisar de mais.
          </h2>
          <p className="mt-5 text-pretty text-base leading-relaxed text-muted-foreground">
            A Nexora permite que você comece sem complicação. Quando precisar de mais capacidade e recursos
            avançados, o Pro amplia suas possibilidades.
          </p>
          <h3 className="mt-8 text-balance text-lg font-semibold">
            Não é apenas mais um plano. É mais capacidade para fazer mais.
          </h3>
          <div className="mt-8">
            <Button asChild size="lg" variant="outline">
              <Link to="/auth">Conhecer o Pro <ArrowRight className="ml-1 h-4 w-4" /></Link>
            </Button>
          </div>
        </div>
      </Section>

      {/* FAQ */}
      <Section>
        <div className="mx-auto max-w-3xl px-5 py-16 lg:py-20">
          <h2 className="text-balance text-center text-2xl font-semibold tracking-tight sm:text-3xl">Perguntas frequentes</h2>
          <div className="mt-10 divide-y divide-border/50 rounded-xl border border-border/60">
            {FAQ.map((f) => (
              <details key={f.q} className="group cursor-pointer p-5">
                <summary className="grid list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-4 text-pretty text-sm font-medium">
                  {f.q}
                  <Plus className="h-4 w-4 shrink-0 text-primary transition-transform duration-300 group-open:rotate-45" />
                </summary>
                <p className="mt-3 text-pretty text-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </Section>

      {/* Lead */}
      <Section>
        <div className="mx-auto max-w-3xl px-5 py-16">
          <h2 className="text-balance text-center text-2xl font-semibold tracking-tight sm:text-3xl">Fale com um especialista</h2>
          <p className="mt-3 text-pretty text-center text-sm text-muted-foreground">
            Conte o que você precisa colocar em prática. Respondemos em minutos.
          </p>
          <div className="mt-8"><LandingLeadForm /></div>
        </div>
      </Section>

      {/* CTA final */}
      <Section>
        <div className="mx-auto max-w-4xl px-5 py-20 text-center">
          <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            Sua próxima ideia não precisa ficar só na sua cabeça.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-base text-muted-foreground">
            Coloque a Nexora para trabalhar e transforme sua próxima ideia em algo real.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Button asChild size="lg">
              <Link to="/auth">Começar gratuitamente <ArrowRight className="ml-1 h-4 w-4" /></Link>
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Crie sua conta e comece a explorar.</p>
        </div>
      </Section>

      <footer className="border-t border-border/50 bg-muted/30">
        <div className="mx-auto max-w-7xl px-5 py-12">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex items-center gap-2">
              <Boxes className="h-5 w-5 text-primary" />
              <span className="text-lg font-semibold">Nexora</span>
            </div>
            <p className="text-xs text-muted-foreground">
              © {new Date().getFullYear()} Nexora. Todos os direitos reservados.
            </p>
          </div>
        </div>
      </footer>
      <WhatsAppButton />
    </div>
  );
}
