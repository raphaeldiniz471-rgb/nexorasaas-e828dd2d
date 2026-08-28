/**
 * NEXORA AI BUILDER — V39_RUNTIME_VALIDATED
 *
 * Regra global: Sincronização atômica baseada em versão (Revision Lock).
 *
 * STATUS: NEXORA_SYSTEM_VERSION = V39_RUNTIME_VALIDATED | V9_VISUAL_RUNTIME_VALIDATION_ACTIVE | V8_VISUAL_SOVEREIGNTY_ACTIVE | V7_CHAT_EDIT_SOVEREIGNTY_ACTIVE | V6_SEMANTIC_SEED_ACTIVE | CANONICAL_VISUAL_PLAN_ACTIVE | PROJECT_DESIGN_TOKENS_ACTIVE | AI_DESIGN_ENGINE_V1_ACTIVE | PROMPT_FIDELITY_GATE_ACTIVE | MEDIA_BANK = CURADORIA_DO_DONO | SYSTEM_SYNC_STATUS = FULLY_SYNCHRONIZED | HOMEPAGE_EDITORIAL_V3_PREMIUM
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { GlobalSettingsButton } from "@/components/global-settings-button";
import { ArrowRight, Plus } from "lucide-react";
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

const NAV = ["Plataforma", "Como funciona", "Para quem", "Pro"];

const HOW = [
  { t: "Você descreve", d: "Conte, em linguagem comum, a ideia ou a necessidade que quer resolver." },
  { t: "A Nexora interpreta", d: "O pedido vira estrutura: páginas, dados, regras e o que precisa existir." },
  { t: "O projeto é construído", d: "A Nexora materializa o projeto com funcionamento real, não uma maquete." },
  { t: "Você publica e evolui", d: "Coloca no ar e continua ajustando pelo chat, com versão a cada mudança." },
];

const CAPACIDADES = [
  { t: "Criar", d: "Tire ideias do papel e transforme-as em experiências digitais." },
  { t: "Organizar", d: "Centralize projetos e mantenha tudo mais fácil de acompanhar." },
  { t: "Automatizar", d: "Reduza tarefas repetitivas e simplifique processos." },
  { t: "Construir", d: "Transforme ideias em sites, páginas e aplicações." },
  { t: "Evoluir", d: "Comece com o que precisa hoje e amplie conforme a necessidade." },
];

const PUBLICO = [
  { t: "Empreendedores", d: "Transformam ideias em negócios, produtos e experiências digitais." },
  { t: "Criadores", d: "Levam conceitos a projetos reais com mais velocidade." },
  { t: "Profissionais", d: "Ganham produtividade e simplificam processos do dia a dia." },
  { t: "Pessoas comuns", d: "Resolvem necessidades e organizam projetos sem depender de tecnologia." },
];

const FAQ = [
  { q: "Preciso saber programar para usar a Nexora?", a: "Não. Você descreve o que precisa e a Nexora cuida da construção, da estrutura e da publicação." },
  { q: "A Nexora serve para quem não tem empresa?", a: "Sim. A Nexora ajuda qualquer pessoa a transformar ideias em projetos reais, organizar informações e simplificar tarefas do dia a dia." },
  { q: "O que dá para criar na Nexora?", a: "Sites, páginas, projetos e aplicações, além da organização e do acompanhamento do que você já está tocando." },
  { q: "Os dados ficam isolados?", a: "Sim. Cada projeto roda com isolamento, políticas de acesso por perfil e separação entre ambientes." },
  { q: "Posso evoluir depois de publicar?", a: "Sim. Você continua ajustando pelo chat e cada mudança gera uma nova versão, com possibilidade de retorno." },
];

/** Representação sóbria da superfície real de criação da Nexora (chat → projeto). */
function ProductSurface() {
  return (
    <div className="overflow-hidden border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="h-2 w-2 rounded-full bg-muted-foreground/40" />
        <span className="h-2 w-2 rounded-full bg-muted-foreground/25" />
        <span className="h-2 w-2 rounded-full bg-muted-foreground/15" />
        <span className="ml-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Nexora · Criador de projetos</span>
      </div>
      <div className="space-y-5 px-6 py-7">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Você</p>
          <p className="mt-2 text-pretty text-sm leading-relaxed">
            Preciso de um site para o meu estúdio, com agenda de horários e uma página de contato.
          </p>
        </div>
        <div className="h-px bg-border" />
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Nexora</p>
          <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
            Entendi. Vou montar a estrutura do projeto, as páginas e o agendamento — e deixar tudo pronto para você publicar.
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            {["Estrutura do projeto", "Páginas e conteúdo", "Agendamento", "Publicação"].map((s, i) => (
              <li key={s} className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-baseline gap-2">
                <span className="font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-pretty">{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

const Rule = () => <div className="h-px w-full bg-border" />;

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-6 py-4 lg:grid-cols-[auto_auto_1fr_auto]">
          <div className="flex min-w-0 items-center gap-2.5">
            <img src={nexoraLogo.url} alt="Nexora" className="h-7 w-auto shrink-0" />
            <span className="truncate font-display text-base font-semibold tracking-tight">Nexora</span>
          </div>
          <div className="flex shrink-0 items-center justify-center lg:justify-start">
            <GlobalSettingsButton align="left" />
          </div>
          <ul className="hidden items-center justify-center gap-9 lg:flex">
            {NAV.map((n) => (
              <li key={n}>
                <a href="#plataforma" className="text-[13px] text-muted-foreground transition-colors hover:text-foreground">{n}</a>
              </li>
            ))}
          </ul>
          <div className="flex shrink-0 items-center gap-2">
            <Button asChild variant="ghost" size="sm"><Link to="/auth">Entrar</Link></Button>
            <Button asChild size="sm"><Link to="/auth">Começar grátis</Link></Button>
          </div>
        </div>
      </nav>

      {/* Hero — editorial, assimétrico */}
      <section id="plataforma">
        <div className="mx-auto grid max-w-6xl items-end gap-14 px-6 pb-20 pt-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16 lg:pb-28 lg:pt-28">
          <div className="max-w-xl">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Plataforma de execução</p>
            <h1 className="mt-6 text-balance font-display text-[2.6rem] font-semibold leading-[1.04] tracking-[-0.02em] sm:text-6xl">
              Transforme suas ideias em soluções que trabalham por você.
            </h1>
            <p className="mt-7 max-w-md text-pretty text-[15px] leading-[1.75] text-muted-foreground">
              Criação, organização e automação em um só lugar. Você descreve o que precisa;
              a Nexora constrói, publica e continua evoluindo com você.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-6">
              <Button asChild size="lg">
                <Link to="/auth">Começar gratuitamente <ArrowRight className="ml-1 h-4 w-4" /></Link>
              </Button>
              <a href="#como-funciona" className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline">
                Ver como funciona
              </a>
            </div>
          </div>
          <div className="lg:pb-2">
            <ProductSurface />
          </div>
        </div>
      </section>

      <Rule />

      {/* Contexto / problema — tipográfico, sem cards */}
      <section>
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:py-28">
          <h2 className="text-balance font-display text-2xl font-semibold leading-tight tracking-[-0.015em] sm:text-[2rem]">
            Hoje, fazer uma ideia sair do papel exige ferramentas demais.
          </h2>
          <div className="max-w-xl space-y-6 text-pretty text-[15px] leading-[1.8] text-muted-foreground">
            <p>
              Criação em um lugar. Organização em outro. Automação em um terceiro. Cada etapa cobra
              tempo, aprendizado e atenção — e a ideia trava antes de existir.
            </p>
            <p className="text-foreground">
              A Nexora existe para reduzir essa distância: um único lugar entre a intenção e o que
              está no ar.
            </p>
          </div>
        </div>
      </section>

      <Rule />

      {/* Como funciona — lista numerada editorial */}
      <section id="como-funciona">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Como funciona</p>
              <h2 className="mt-5 text-balance font-display text-2xl font-semibold leading-tight tracking-[-0.015em] sm:text-[2rem]">
                Do pedido em linguagem comum ao projeto publicado.
              </h2>
            </div>
            <ol className="divide-y divide-border border-t border-border">
              {HOW.map((h, i) => (
                <li key={h.t} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4 py-6">
                  <span className="font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <h3 className="text-pretty text-[15px] font-medium">{h.t}</h3>
                    <p className="mt-1.5 max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">{h.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <Rule />

      {/* Capacidades — índice tipográfico, sem ícones */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <h2 className="max-w-2xl text-balance font-display text-2xl font-semibold leading-tight tracking-[-0.015em] sm:text-[2rem]">
            Uma plataforma para criar, organizar e executar.
          </h2>
          <dl className="mt-14 divide-y divide-border border-y border-border">
            {CAPACIDADES.map((c) => (
              <div key={c.t} className="grid gap-2 py-6 sm:grid-cols-[minmax(0,0.35fr)_minmax(0,1fr)] sm:gap-10">
                <dt className="font-display text-lg font-medium tracking-tight">{c.t}</dt>
                <dd className="max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground">{c.d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <Rule />

      {/* Para quem — grid sóbrio, sem cards */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <div className="max-w-xl">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Para quem</p>
            <h2 className="mt-5 text-balance font-display text-2xl font-semibold leading-tight tracking-[-0.015em] sm:text-[2rem]">
              A Nexora se adapta ao que você quer fazer.
            </h2>
          </div>
          <div className="mt-14 grid gap-x-12 gap-y-10 sm:grid-cols-2">
            {PUBLICO.map((p) => (
              <div key={p.t} className="border-t border-border pt-5">
                <h3 className="text-pretty text-[15px] font-medium">{p.t}</h3>
                <p className="mt-2 max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground">{p.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Rule />

      {/* Declaração + Pro */}
      <section>
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:py-28">
          <div>
            <h2 className="max-w-lg text-balance font-display text-[1.9rem] font-semibold leading-[1.15] tracking-[-0.02em] sm:text-[2.4rem]">
              Menos ferramentas. Menos complexidade. Mais execução.
            </h2>
            <p className="mt-6 max-w-md text-pretty text-[15px] leading-[1.8] text-muted-foreground">
              Em vez de espalhar seu trabalho por dezenas de ferramentas, a Nexora reúne mais
              possibilidades em uma experiência simples e consistente.
            </p>
          </div>
          <div className="border-l border-border pl-8 lg:pl-10">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Pro</p>
            <h3 className="mt-5 text-balance font-display text-xl font-medium leading-snug tracking-tight">
              Comece grátis. Evolua quando precisar de mais capacidade.
            </h3>
            <p className="mt-4 max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground">
              O Pro amplia o que você consegue fazer quando o seu projeto cresce — sem trocar de
              plataforma e sem recomeçar.
            </p>
            <div className="mt-7">
              <Button asChild variant="outline">
                <Link to="/auth">Conhecer o Pro <ArrowRight className="ml-1 h-4 w-4" /></Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <Rule />

      {/* FAQ */}
      <section>
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 lg:grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)] lg:py-28">
          <h2 className="font-display text-2xl font-semibold leading-tight tracking-[-0.015em] sm:text-[2rem]">
            Perguntas frequentes
          </h2>
          <div className="divide-y divide-border border-y border-border">
            {FAQ.map((f) => (
              <details key={f.q} className="group cursor-pointer py-5">
                <summary className="grid list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-6 text-pretty text-[15px] font-medium">
                  {f.q}
                  <Plus className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300 group-open:rotate-45" />
                </summary>
                <p className="mt-3 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <Rule />

      {/* Contato */}
      <section>
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div>
            <h2 className="text-balance font-display text-2xl font-semibold leading-tight tracking-[-0.015em]">
              Fale com um especialista
            </h2>
            <p className="mt-4 max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground">
              Conte o que você precisa colocar em prática.
            </p>
          </div>
          <div className="max-w-xl"><LandingLeadForm /></div>
        </div>
      </section>

      <Rule />

      {/* CTA final */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-24 lg:py-32">
          <h2 className="max-w-2xl text-balance font-display text-[2.1rem] font-semibold leading-[1.1] tracking-[-0.02em] sm:text-[2.75rem]">
            Sua próxima ideia não precisa ficar só na sua cabeça.
          </h2>
          <div className="mt-10 flex flex-wrap items-center gap-6">
            <Button asChild size="lg">
              <Link to="/auth">Começar gratuitamente <ArrowRight className="ml-1 h-4 w-4" /></Link>
            </Button>
            <span className="text-sm text-muted-foreground">Crie sua conta e comece a explorar.</span>
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 py-12 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <img src={nexoraLogo.url} alt="" className="h-6 w-auto" aria-hidden="true" />
            <span className="font-display text-sm font-semibold tracking-tight">Nexora</span>
          </div>
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Nexora. Todos os direitos reservados.
          </p>
        </div>
      </footer>
      <WhatsAppButton />
    </div>
  );
}
