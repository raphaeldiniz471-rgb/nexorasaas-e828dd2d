import { createFileRoute } from "@tanstack/react-router";
import {
  Sparkles, Rocket, Zap, Code2, Palette, Database, Globe, CreditCard,
  Shield, Cpu, LayoutDashboard, Layers, ArrowRight, Check, Star,
  Wand2, Brain, Briefcase, GraduationCap, Play, ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import heroImg from "@/assets/hero.jpg";

export const Route = createFileRoute("/")({ component: Index });

const modules = [
  { n: "01", icon: Sparkles, title: "Fundamentos da Nova Era", desc: "O que é IA, como sites funcionam, front-end, back-end, domínio, hospedagem e SaaS — explicado do absoluto zero." },
  { n: "02", icon: Brain, title: "As Melhores IAs para Criar Sites", desc: "Lovable, Cursor, v0, Bolt, Framer AI, Midjourney. O que cada uma faz e quando usar." },
  { n: "03", icon: Wand2, title: "Prompts Profissionais", desc: "A arte de instruir IAs como um sênior. Frameworks de prompt que geram resultados de agência premium." },
  { n: "04", icon: Palette, title: "UX/UI Premium & Branding", desc: "Design inspirado em Apple, Linear e Stripe. Tipografia, grids, hierarquia e estética cinematográfica." },
  { n: "05", icon: Layers, title: "Landing Pages que Convertem", desc: "Estruturas modernas, copywriting, prova social e CTAs que transformam visitas em vendas." },
  { n: "06", icon: Zap, title: "Motion Design & Microinterações", desc: "Animações de scroll, parallax, partículas e transições suaves que elevam qualquer projeto." },
  { n: "07", icon: Database, title: "Backend, APIs & Banco de Dados", desc: "Autenticação, dashboards, integrações e tudo que um SaaS de verdade precisa." },
  { n: "08", icon: CreditCard, title: "Monetização & Pagamentos", desc: "Stripe, assinaturas, planos, checkout. Como cobrar pelos sites e SaaS que você cria." },
  { n: "09", icon: Globe, title: "Domínio, Deploy & Performance", desc: "Coloque seu site no ar com domínio próprio, SSL, otimização e velocidade de startup bilionária." },
  { n: "10", icon: Briefcase, title: "Portfólio & Carreira", desc: "Como precificar, atender clientes, construir autoridade e viver de criação de sites com IA." },
];

const features = [
  { icon: Rocket, title: "Do Zero ao Online", desc: "Você termina com sites reais funcionando na internet, não apenas teoria." },
  { icon: Cpu, title: "Sem Saber Programar", desc: "A IA escreve o código. Você aprende a dirigir como um arquiteto." },
  { icon: LayoutDashboard, title: "Projetos Reais", desc: "Landing pages, SaaS, dashboards, e-commerce — tudo construído na prática." },
  { icon: Shield, title: "Suporte & Comunidade", desc: "Acesso a um grupo exclusivo de criadores e mentoria contínua." },
];

const stack = ["Lovable", "Cursor", "v0", "Bolt", "Framer", "Vercel", "Supabase", "Stripe", "Figma", "GPT-5", "Claude", "Midjourney"];

function Index() {
  return (
    <main className="relative min-h-screen bg-background text-foreground">
      {/* NAV */}
      <header className="fixed top-0 z-50 w-full border-b border-white/5 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <a href="#" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-sky-400 text-black">
              <Sparkles className="h-4 w-4" />
            </span>
            Criador de Sites com IA
          </a>
          <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
            <a href="#modulos" className="hover:text-foreground transition">Módulos</a>
            <a href="#stack" className="hover:text-foreground transition">Stack</a>
            <a href="#precos" className="hover:text-foreground transition">Preços</a>
            <a href="#faq" className="hover:text-foreground transition">FAQ</a>
          </nav>
          <Button className="bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90 glow-sm">
            Quero Entrar <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden pt-32 pb-24">
        <div className="absolute inset-0 bg-grid opacity-40" />
        <div className="absolute inset-0 bg-radial-glow" />
        <div className="absolute left-1/2 top-20 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-violet-500/20 blur-[120px] animate-pulse-glow" />

        <div className="relative mx-auto max-w-6xl px-6 text-center animate-float-up">
          <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs text-muted-foreground backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Nova turma 2026 — vagas limitadas
          </div>
          <h1 className="text-balance text-5xl font-semibold tracking-tight md:text-7xl lg:text-8xl">
            <span className="text-gradient">Crie sites profissionais</span>
            <br />
            <span className="text-foreground/90">com Inteligência Artificial</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-balance text-base text-muted-foreground md:text-lg">
            Do zero ao SaaS. Aprenda a construir landing pages, dashboards e produtos
            digitais completos usando as IAs mais avançadas — sem precisar saber programar.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button size="lg" className="h-12 bg-gradient-to-r from-violet-500 to-sky-400 px-8 text-black hover:opacity-90 glow">
              Garantir minha vaga <ArrowRight className="h-4 w-4" />
            </Button>
            <Button size="lg" variant="outline" className="h-12 border-white/10 bg-white/5 px-8 backdrop-blur hover:bg-white/10">
              <Play className="h-4 w-4" /> Ver aula gratuita
            </Button>
          </div>

          <div className="mt-16 relative mx-auto max-w-5xl">
            <div className="absolute -inset-4 rounded-3xl bg-gradient-to-r from-violet-500/30 to-sky-400/30 blur-2xl opacity-60" />
            <div className="relative overflow-hidden rounded-2xl border border-white/10 card-premium">
              <img src={heroImg} alt="Workspace de criação de sites com IA" width={1600} height={1024} className="w-full" />
            </div>
          </div>
        </div>
      </section>

      {/* STACK */}
      <section id="stack" className="relative border-y border-white/5 bg-white/[0.02] py-12">
        <div className="mx-auto max-w-6xl px-6">
          <p className="mb-8 text-center text-xs uppercase tracking-widest text-muted-foreground">
            Você dominará as ferramentas mais poderosas do mercado
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 text-lg font-medium text-muted-foreground/70">
            {stack.map((s) => (
              <span key={s} className="transition hover:text-foreground">{s}</span>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="relative py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs uppercase tracking-widest text-violet-300">Por que este curso</span>
            <h2 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Uma <span className="text-gradient">transformação real</span>, não mais um curso
            </h2>
          </div>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div key={f.title} className="card-premium rounded-2xl p-6">
                <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-violet-500/20 to-sky-400/20 border border-white/10">
                  <f.icon className="h-5 w-5 text-violet-300" />
                </div>
                <h3 className="font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MODULOS */}
      <section id="modulos" className="relative py-24">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
        <div className="mx-auto max-w-6xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs uppercase tracking-widest text-violet-300">Grade Completa</span>
            <h2 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              10 módulos progressivos
            </h2>
            <p className="mt-4 text-muted-foreground">
              Do conceito mais básico ao deploy de SaaS completos. Construído para iniciantes absolutos.
            </p>
          </div>

          <div className="mt-14 grid gap-5 md:grid-cols-2">
            {modules.map((m) => (
              <div key={m.n} className="card-premium group relative overflow-hidden rounded-2xl p-6">
                <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-violet-500/10 blur-3xl opacity-0 transition group-hover:opacity-100" />
                <div className="relative flex items-start gap-4">
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/10 bg-gradient-to-br from-violet-500/15 to-sky-400/15">
                    <m.icon className="h-5 w-5 text-sky-300" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-baseline gap-3">
                      <span className="text-xs font-mono text-muted-foreground">{m.n}</span>
                      <h3 className="text-lg font-semibold">{m.title}</h3>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">{m.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* RESULTS */}
      <section className="relative py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="card-premium relative overflow-hidden rounded-3xl p-10 md:p-16">
            <div className="absolute -left-20 top-0 h-72 w-72 rounded-full bg-violet-500/20 blur-3xl" />
            <div className="absolute -right-20 bottom-0 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl" />
            <div className="relative grid gap-12 lg:grid-cols-2 lg:items-center">
              <div>
                <span className="text-xs uppercase tracking-widest text-violet-300">O que você terá</span>
                <h2 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
                  Sites reais. <br /> Online. <br /> No seu portfólio.
                </h2>
                <p className="mt-5 text-muted-foreground">
                  Ao final do curso você terá projetos publicados, capacidade técnica para
                  atender clientes e a habilidade mais valorizada da próxima década.
                </p>
              </div>
              <ul className="space-y-4">
                {[
                  "Portfólio com 5+ projetos reais publicados",
                  "Templates premium e biblioteca de prompts",
                  "Acesso vitalício às atualizações do curso",
                  "Comunidade privada de criadores",
                  "Mentorias ao vivo mensais",
                  "Certificado profissional reconhecido",
                ].map((t) => (
                  <li key={t} className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-6 w-6 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-sky-400 text-black">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-sm">{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="precos" className="relative py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs uppercase tracking-widest text-violet-300">Investimento</span>
            <h2 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Acesso completo e vitalício
            </h2>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:max-w-4xl lg:mx-auto">
            <div className="card-premium rounded-2xl p-8">
              <h3 className="text-sm uppercase tracking-widest text-muted-foreground">Essencial</h3>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-5xl font-semibold">R$ 497</span>
                <span className="text-muted-foreground">à vista</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">ou 12x de R$ 49,70</p>
              <ul className="mt-8 space-y-3 text-sm">
                {["10 módulos completos", "Templates premium", "Comunidade", "1 ano de acesso"].map((i) => (
                  <li key={i} className="flex gap-2"><Check className="h-4 w-4 text-violet-300" /> {i}</li>
                ))}
              </ul>
              <Button variant="outline" className="mt-8 w-full border-white/10 bg-white/5">Começar agora</Button>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-violet-400/30 bg-gradient-to-b from-violet-500/10 to-sky-400/5 p-8 glow">
              <div className="absolute right-6 top-6 rounded-full bg-gradient-to-r from-violet-500 to-sky-400 px-3 py-1 text-xs font-medium text-black">
                Mais escolhido
              </div>
              <h3 className="text-sm uppercase tracking-widest text-violet-200">Pro Vitalício</h3>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-5xl font-semibold text-gradient">R$ 997</span>
                <span className="text-muted-foreground">à vista</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">ou 12x de R$ 99,70</p>
              <ul className="mt-8 space-y-3 text-sm">
                {[
                  "Tudo do Essencial",
                  "Acesso vitalício e atualizações",
                  "Mentorias ao vivo mensais",
                  "Projetos avançados de SaaS",
                  "Certificado profissional",
                ].map((i) => (
                  <li key={i} className="flex gap-2"><Check className="h-4 w-4 text-violet-300" /> {i}</li>
                ))}
              </ul>
              <Button className="mt-8 w-full bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90">
                Garantir vaga <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="relative py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs uppercase tracking-widest text-violet-300">Resultados</span>
            <h2 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Alunos transformando carreiras
            </h2>
          </div>
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {[
              { n: "Marina A.", r: "Designer", t: "Lancei meu primeiro SaaS em 3 semanas. Mudei de carreira." },
              { n: "Rafael S.", r: "Empreendedor", t: "Economizei R$ 40k que pagaria em agência. Os sites ficam melhores." },
              { n: "Juliana P.", r: "Iniciante", t: "Nunca tinha programado. Hoje atendo clientes pagantes." },
            ].map((t) => (
              <div key={t.n} className="card-premium rounded-2xl p-6">
                <div className="flex gap-1 text-amber-300">
                  {Array.from({ length: 5 }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}
                </div>
                <p className="mt-4 text-sm text-foreground/90">"{t.t}"</p>
                <div className="mt-5 flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-violet-500 to-sky-400" />
                  <div>
                    <div className="text-sm font-medium">{t.n}</div>
                    <div className="text-xs text-muted-foreground">{t.r}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="relative py-24">
        <div className="mx-auto max-w-3xl px-6">
          <div className="text-center">
            <span className="text-xs uppercase tracking-widest text-violet-300">Dúvidas frequentes</span>
            <h2 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Antes de começar
            </h2>
          </div>
          <Accordion type="single" collapsible className="mt-12">
            {[
              { q: "Preciso saber programar?", a: "Não. O curso foi desenhado para iniciantes absolutos. A IA escreve o código — você aprende a comandar." },
              { q: "Quanto tempo dura?", a: "Você tem acesso vitalício. No ritmo recomendado, conclui em 8 a 12 semanas." },
              { q: "Funciona em qualquer computador?", a: "Sim. Tudo roda no navegador. Não é necessário máquina potente." },
              { q: "Vou conseguir cobrar pelos sites?", a: "Sim. Um módulo inteiro é dedicado a precificação, propostas e atendimento de clientes." },
              { q: "Tem garantia?", a: "7 dias de garantia incondicional. Se não gostar, devolvemos 100%." },
            ].map((f, i) => (
              <AccordionItem key={i} value={`i${i}`} className="border-white/10">
                <AccordionTrigger className="text-left text-base hover:no-underline">{f.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* CTA */}
      <section className="relative py-24">
        <div className="mx-auto max-w-5xl px-6">
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-violet-600/20 via-background to-sky-500/20 p-12 text-center md:p-20 glow">
            <div className="absolute inset-0 bg-grid opacity-30" />
            <div className="relative">
              <GraduationCap className="mx-auto h-12 w-12 text-violet-300" />
              <h2 className="mt-6 text-4xl font-semibold tracking-tight md:text-6xl">
                A nova era começou.
                <br />
                <span className="text-gradient">Você vai assistir ou criar?</span>
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-muted-foreground">
                Junte-se a milhares de criadores que estão construindo o futuro da web com IA.
              </p>
              <Button size="lg" className="mt-10 h-14 bg-gradient-to-r from-violet-500 to-sky-400 px-10 text-black hover:opacity-90">
                Garantir minha vaga agora <ArrowRight className="h-4 w-4" />
              </Button>
              <p className="mt-4 text-xs text-muted-foreground">7 dias de garantia · Acesso imediato</p>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-white/5 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-sm text-muted-foreground md:flex-row">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 place-items-center rounded-md bg-gradient-to-br from-violet-500 to-sky-400 text-black">
              <Sparkles className="h-3 w-3" />
            </span>
            Criador de Sites com IA © {new Date().getFullYear()}
          </div>
          <div className="flex gap-6">
            <a href="#" className="hover:text-foreground">Termos</a>
            <a href="#" className="hover:text-foreground">Privacidade</a>
            <a href="#" className="hover:text-foreground">Contato</a>
          </div>
        </div>
      </footer>
    </main>
  );
}
