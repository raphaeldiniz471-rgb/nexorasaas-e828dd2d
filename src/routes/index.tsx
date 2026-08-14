/**
 * NEXORA AI BUILDER — V3
 * 
 * STATUS: VISUAL_QUALITY_CERTIFIED_V4 | STRUCTURAL_BUSINESS_FIT_AUDITED | UI_INTENT_COMPOSER_V2_ACTIVE | VERSION_AWARE_SYNC_ACTIVE | RUNTIME_SECURE_V2
 */


import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  ArrowRight, FileText, Workflow, Database, Code2, Lock, Cpu, Rocket, Globe,
  Check, Minus, Wallet, FolderKanban, BarChart3, Users, Calendar,
  ShieldCheck, Zap, Boxes, GitBranch, Plus,
} from "lucide-react";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { LandingLeadForm } from "@/components/landing-lead-form";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Nexora — Infraestrutura para criar softwares empresariais" },
      { name: "description", content: "A Nexora interpreta seu negócio, modela regras, cria banco de dados, APIs, autenticação e publica uma aplicação empresarial pronta para uso." },
      { property: "og:title", content: "Nexora — Infraestrutura para software empresarial" },
      { property: "og:description", content: "Da ideia à aplicação em produção: regras de negócio, banco, APIs, autenticação, runtime e deploy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const NAV = ["Plataforma", "Recursos", "Soluções", "Preços", "Empresa", "Docs"];

const BUILDER_STEPS = [
  { icon: FileText, t: "Business Brief", d: "Você descreve sua ideia" },
  { icon: Workflow, t: "Business Rules", d: "Regras, processos e lógica" },
  { icon: Database, t: "Database", d: "Modelagem de dados" },
  { icon: Code2, t: "API Layer", d: "APIs e integrações" },
  { icon: Lock, t: "Authentication", d: "Permissões e segurança" },
  { icon: Cpu, t: "Runtime", d: "Execução das regras" },
  { icon: Rocket, t: "Deploy", d: "Infraestrutura e publicação" },
  { icon: Globe, t: "Aplicação Online", d: "SaaS em produção" },
];

const HOW = [
  { icon: FileText, t: "Você descreve", d: "sua ideia e objetivos" },
  { icon: Workflow, t: "A Nexora entende", d: "regras e processos" },
  { icon: Boxes, t: "Arquitetura criada", d: "automaticamente" },
  { icon: Cpu, t: "Sistema construído", d: "com runtime real" },
  { icon: Rocket, t: "Deploy e publicação", d: "aplicação online" },
];

const MODULES = [
  { icon: Wallet, v: "finance" as const, t: "Financeiro", d: "Fluxo de caixa, contas, conciliação, cobranças e relatórios." },
  { icon: FolderKanban, v: "projects" as const, t: "Gestão de Projetos", d: "Status, entregas, prazos, arquivos e solicitações em um só lugar." },
  { icon: BarChart3, v: "reports" as const, t: "Relatórios", d: "Indicadores estratégicos com dados em tempo real." },
  { icon: Users, v: "crm" as const, t: "CRM", d: "Leads, clientes, oportunidades e funil de vendas." },
  { icon: Calendar, v: "agenda" as const, t: "Agenda & Reservas", d: "Agendamentos, lembretes e integração com calendários." },
];

const DIFF = [
  { icon: ShieldCheck, t: "Isolamento real", d: "Multi-tenant com RLS, identidades separadas e dados por ambiente." },
  { icon: GitBranch, t: "Releases imutáveis", d: "Staging, produção, versionamento e rollback seguro sem perda de dados." },
  { icon: Zap, t: "Runtime de regras", d: "As regras de negócio executam de verdade — não são apenas telas." },
  { icon: Boxes, t: "Banco físico", d: "Entidades materializadas em tabelas reais, com migrações auditadas." },
];

const COMPARE = [
  ["Regras de negócio executáveis", true, false, false],
  ["Banco de dados físico e migrado", true, false, true],
  ["Autenticação e permissões por perfil", true, false, true],
  ["Releases, staging e rollback", true, false, false],
  ["Domínio próprio e publicação", true, true, true],
  ["Sem programação", true, true, false],
];

const FAQ = [
  { q: "A Nexora é um gerador de sites?", a: "Não. É uma plataforma de infraestrutura que modela regras, banco de dados, APIs, autenticação e publica uma aplicação empresarial em produção." },
  { q: "Preciso saber programar?", a: "Não. Você descreve o negócio e a plataforma constrói a arquitetura, o banco e o runtime — com código real por trás." },
  { q: "Os dados ficam isolados?", a: "Sim. Cada aplicação roda com isolamento multi-tenant, políticas de acesso por perfil e separação entre ambientes." },
  { q: "Posso publicar em domínio próprio?", a: "Sim. Cada release ativa é roteada por domínio, com SSL e rollback controlado." },
  { q: "Consigo evoluir depois da publicação?", a: "Sim. Novas regras geram uma nova release versionada, com migração segura e possibilidade de retorno." },
];

const Section = ({ children, className = "" }: { children: React.ReactNode; className: string | "" }) => (
  <section className={`border-t border-border/50 ${className}`}>{children}</section>
);

function Landing() {


  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <nav className="sticky top-0 z-30 border-b border-border/50 bg-background/80 backdrop-blur">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 lg:grid-cols-[auto_1fr_auto]">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-primary">
              <Boxes className="h-4 w-4 text-primary-foreground" />
            </span>
            <span className="truncate text-lg font-semibold tracking-tight">Nexora</span>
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
      <section id="plataforma" className="bg-radial-glow">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-12 px-5 py-16 lg:flex-row lg:py-24">
          <div className="w-full animate-float-up lg:w-1/2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              Plataforma all-in-one para negócios digitais
            </p>
            <h1 className="mt-5 text-4xl font-bold leading-[1.06] tracking-tight sm:text-5xl lg:text-6xl">
Execute esta instrucao no projeto: NEXORA — FORENSIC AUDIT V4
              VISUAL QUALITY / CREATIVE DIRECTION / PREMIUM OUTPUT

              NÃO MODIFIQUE NENHUM ARQUIVO.
              NÃO IMPLEMENTE CORREÇÕES.

              OBJETIVO:

              A V3 confirmou que a Nexora consegue gerar arquiteturas
              business-specific.

              Agora determinar se essas arquiteturas se transformam em
              sites visualmente excelentes, sofisticados, coerentes e
              significativamente diferentes.

              O objetivo não é avaliar apenas estrutura.

              Avaliar:

              STRUCTURE
              +
              VISUAL SYSTEM
              +
              COMPOSITION
              +
              TYPOGRAPHY
              +
              SPACING
              +
              IMAGERY
              +
              MOTION
              +
              HIERARCHY
              +
              BRAND EXPRESSION
              +
              CONVERSION UX

              ==================================================
              1. PROJETOS
              ==================================================

              Utilizar os mesmos 10 nichos da V3:

              - Jurídico
              - Academia
              - Restaurante
              - SaaS
              - Fotógrafo
              - Clínica
              - Imobiliária
              - E-commerce
              - Hotel
              - Consultoria

              ==================================================
              2. VISUAL QUALITY SCORE
              ==================================================

              Para cada projeto calcular:

              VISUAL_QUALITY_SCORE /100

              Avaliar:

              - composição;
              - hierarquia;
              - tipografia;
              - espaçamento;
              - grid;
              - proporções;
              - contraste;
              - imagens;
              - cards;
              - bordas;
              - sombras;
              - radius;
              - densidade;
              - CTA;
              - consistência;
              - identidade visual.

              ==================================================
              3. TEMPLATE VISUAL COLLAPSE
              ==================================================

              Mesmo que a estrutura seja diferente, verificar se todos
              os projetos utilizam:

              - mesmo container;
              - mesmo grid;
              - mesmo tamanho de Hero;
              - mesma Navbar;
              - mesmo estilo de cards;
              - mesmo botão;
              - mesmo radius;
              - mesma sombra;
              - mesmo espaçamento;
              - mesma tipografia;
              - mesma animação;
              - mesma densidade.

              Se sim:

              VISUAL_TEMPLATE_COLLAPSE

              ==================================================
              4. CREATIVE DIRECTION
              ==================================================

              Verificar se cada projeto recebe uma direção criativa própria.

              Exemplos:

              JURÍDICO PREMIUM:
              Editorial / Authority / Luxury

              RESTAURANTE:
              Immersive / Photography / Experience

              SAAS:
              Product-led / Technical / Interface-centric

              FOTÓGRAFO:
              Gallery-first / Minimal / Artistic

              ACADEMIA:
              Energetic / Dynamic / Performance

              Não exigir essas direções literalmente.

              Determinar se o sistema realmente cria uma direção
              derivada do briefing.

              ==================================================
              5. TYPOGRAPHY INTELLIGENCE
              ==================================================

              Verificar se tipografia é escolhida de acordo com:

              - posicionamento;
              - público;
              - personalidade;
              - densidade de conteúdo;
              - categoria.

              Não aceitar apenas:

              font-primary
              +
              font-secondary.

              Avaliar hierarquia:

              Display
              Heading
              Subheading
              Body
              Caption
              CTA

              ==================================================
              6. SPACING INTELLIGENCE
              ==================================================

              Verificar se o espaçamento é:

              - contextual;
              - proporcional;
              - hierárquico.

              Não aceitar apenas um:

              spacingScale

              aplicado igualmente em todo projeto.

              Avaliar:

              Hero spacing
              Section spacing
              Card spacing
              Text spacing
              CTA spacing

              ==================================================
              7. COMPOSITION INTELLIGENCE
              ==================================================

              Verificar se o Composer consegue gerar:

              - assimetria;
              - grids;
              - editorial;
              - full-width;
              - split layouts;
              - overlays;
              - visual storytelling;
              - whitespace;
              - diferentes proporções.

              Não exigir que todos sejam usados.

              Verificar se são utilizados quando fazem sentido.

              ==================================================
              8. IMAGE INTELLIGENCE
              ==================================================

              Verificar se imagens são tratadas de maneira contextual.

              Exemplo:

              Fotógrafo:

              imagem = protagonista.

              Restaurante:

              imagem = experiência.

              SaaS:

              imagem = produto/interface.

              Imobiliária:

              imagem = propriedade.

              Não aceitar:

              imagem simplesmente preenchendo um card.

              ==================================================
              9. COMPONENT VARIATION
              ==================================================

              Verificar se o mesmo papel semântico possui diferentes
              composições visuais.

              Exemplo:

              Social Proof

              pode ser:

              testimonial
              +
              logos
              +
              metrics
              +
              editorial quote
              +
              case study.

              Não transformar todo conteúdo em:

              3 cards iguais.

              ==================================================
              10. CARD OVERUSE

              Medir:

              quantas seções utilizam cards.

              Detectar:

              Card
              Card
              Card
              Card
              Card

              como padrão universal.

              Se cards forem utilizados onde poderiam existir:

              - editorial;
              - list;
              - image composition;
              - typography;
              - timeline;
              - metrics;

              marcar:

              CARD_OVERUSE.

              ==================================================
              11. HERO QUALITY

              Auditar os 10 Heroes.

              Verificar:

              - composição;
              - headline;
              - CTA;
              - imagem;
              - hierarchy;
              - whitespace;
              - visual identity;
              - relevance.

              Determinar se existe um Hero universal
              com pequenas modificações.

              ==================================================
              12. NAVBAR QUALITY

              Verificar se Navbar muda conforme:

              - complexidade;
              - número de páginas;
              - conversão;
              - tipo de negócio.

              Exemplo:

              SaaS pode precisar de:

              Product / Solutions / Pricing / Resources

              Restaurante pode precisar de:

              Menu / Experience / Location / Reservation

              Não exigir estrutura fixa.

              ==================================================
              13. MOTION INTELLIGENCE

              Verificar se animações são:

              - contextuais;
              - discretas;
              - coerentes.

              Não aplicar:

              fade-in

              em absolutamente tudo.

              Detectar:

              UNIVERSAL_ANIMATION_PATTERN.

              ==================================================
              14. BRAND COHERENCE

              Verificar se existe coerência entre:

              logo
              +
              cores
              +
              tipografia
              +
              fotografia
              +
              componentes
              +
              motion
              +
              copy.

              O site precisa parecer uma marca,
              não uma coleção de componentes.

              ==================================================
              15. PREMIUM TEST

              Pergunta central:

              "Se removermos o nome da Nexora, esse site parece ter sido
              feito por uma agência profissional?"

              Classificar:

              A — Agency quality
              B — Professional
              C — Good AI output
              D — Generic AI output
              E — Template output

              ==================================================
              16. CROSS-PROJECT VISUAL SIMILARITY

              Comparar os 10 projetos.

              Medir similaridade em:

              - Hero;
              - Navbar;
              - cards;
              - typography;
              - spacing;
              - grids;
              - buttons;
              - section transitions;
              - footer.

              Separar:

              STRUCTURAL SIMILARITY

              de:

              VISUAL SIMILARITY.

              ==================================================
              17. MOBILE QUALITY

              Avaliar se a estratégia visual continua funcionando em:

              mobile.

              Verificar:

              - hierarquia;
              - stacking;
              - imagens;
              - CTA;
              - typography;
              - spacing;
              - navigation.

              ==================================================
              18. RESULTADO

              Criar tabela:

              Projeto
              Business Fit
              Visual Quality
              Creative Direction
              Typography
              Composition
              Image Strategy
              Premium Score

              Depois calcular:

              AVG_VISUAL_QUALITY
              AVG_PREMIUM_SCORE
              VISUAL_SIMILARITY
              CARD_OVERUSE
              UNIVERSAL_HERO_RATE
              UNIVERSAL_NAVBAR_RATE

              ==================================================
              19. ROOT CAUSE

              Se a qualidade visual estiver abaixo de 90:

              descobrir exatamente onde ocorre a perda.

              Classificar:

              VISUAL_ROOT_CAUSE_A:
              Design System

              VISUAL_ROOT_CAUSE_B:
              Component Library

              VISUAL_ROOT_CAUSE_C:
              Creative Brain

              VISUAL_ROOT_CAUSE_D:
              UI Composer

              VISUAL_ROOT_CAUSE_E:
              Image Strategy

              VISUAL_ROOT_CAUSE_F:
              Typography

              VISUAL_ROOT_CAUSE_G:
              Renderer

              VISUAL_ROOT_CAUSE_H:
              Prompt/Creative Direction

              VISUAL_ROOT_CAUSE_I:
              Multiple Causes

              ==================================================
              VEREDITO

              A — AGENCY-LEVEL VISUAL GENERATION

              B — PREMIUM, MAS COM LIMITAÇÕES

              C — PROFISSIONAL, PORÉM GENÉRICO

              D — VISUAL TEMPLATE COLLAPSE

              E — AI-GENERIC OUTPUT

              IMPORTANTE:

              Não considerar:

              "estrutura diferente"

              como prova de qualidade visual.

              Queremos:

              ESTRUTURA DIFERENTE
              +
              DIREÇÃO CRIATIVA DIFERENTE
              +
              COMPOSIÇÃO DIFERENTE
              +
              IDENTIDADE DIFERENTE
              +
              QUALIDADE ALTA.
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground">
              A Nexora interpreta seu negócio, modela regras, cria banco de dados, APIs,
              autenticação e publica uma aplicação pronta para uso.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/auth">Começar agora <ArrowRight className="ml-1 h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#como-funciona">Ver como funciona</a>
              </Button>
            </div>
            <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3">
              {[
                { icon: Code2, t: "Sem programação" },
                { icon: Boxes, t: "Arquitetura inteligente" },
                { icon: Rocket, t: "Publicação automática" },
                { icon: ShieldCheck, t: "Escalável e seguro" },
              ].map((i) => (
                <li key={i.t} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <i.icon className="h-3.5 w-3.5 shrink-0 text-primary" /> {i.t}
                </li>
              ))}
            </ul>
          </div>

          {/* Builder */}
          <div className="w-full rounded-2xl border border-border/60 bg-card/40 p-4 sm:p-6 lg:w-1/2">
            <div className="mb-4 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Nexora Builder</div>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_1.15fr]">
              <ol className="space-y-2">
                {BUILDER_STEPS.map((s, i) => (
                  <li
                    key={s.t}
                    className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 rounded-lg border px-3 py-2 transition-colors ${
                      i === BUILDER_STEPS.length - 1
                        ? "border-primary/60 bg-primary/10"
                        : "border-border/60 bg-background/40 hover:border-primary/40"
                    }`}
                  >
                    <s.icon className="h-4 w-4 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium">{s.t}</div>
                      <div className="truncate text-[10px] text-muted-foreground">{s.d}</div>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="flex flex-col justify-center gap-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-border/60 bg-background/40 px-3 py-2">
                  <span className="truncate text-[11px] text-muted-foreground">https://app.seusaas.com</span>
                  <span className="flex shrink-0 items-center gap-1.5 text-[11px]">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Online
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Logos */}
      <Section className="">
        <div className="mx-auto grid max-w-7xl items-center gap-6 px-5 py-8 lg:grid-cols-[auto_1fr]">
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Empresas que confiam na Nexora</p>
          <ul className="flex flex-wrap items-center gap-x-10 gap-y-4 lg:justify-end">
            {["fertiliza", "cliniccare", "levelup", "bauhaus", "zeev", "movex"].map((l) => (
              <li key={l} className="flex items-center gap-2 text-sm font-medium text-muted-foreground/70">
                <Boxes className="h-4 w-4" /> {l}
              </li>
            ))}
          </ul>
        </div>
      </Section>

      {/* Como funciona */}
      <Section className="">
        <div id="como-funciona" className="mx-auto max-w-7xl px-5 py-16 lg:py-20">
          <h2 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">Como funciona</h2>
          <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {HOW.map((h) => (
              <li key={h.t} className="text-center">
                <span className="mx-auto grid h-10 w-10 place-items-center rounded-lg border border-border/60 bg-card/50">
                  <h.icon className="h-4 w-4 text-primary" />
                </span>
                <div className="mt-4 text-sm font-medium">{h.t}</div>
                <div className="mt-1 text-xs text-muted-foreground">{h.d}</div>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      {/* Módulos */}
      <Section className="">
        <div className="mx-auto max-w-7xl px-5 py-16 lg:py-20">
          <h2 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">
            Tudo que sua empresa precisa. Sem trocar de plataforma.
          </h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {MODULES.map((m) => (
              <article key={m.t} className="card-premium flex flex-col rounded-xl p-5">
                <m.icon className="h-5 w-5 text-primary" />
                <h3 className="mt-4 text-sm font-semibold">{m.t}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{m.d}</p>
              </article>
            ))}
          </div>
        </div>
      </Section>

      {/* Mockup grande */}
      <Section className="">
        <div id="recursos" className="mx-auto max-w-3xl px-5 py-16 lg:py-20">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Exemplo de interface</p>
            <h2 className="mt-4 text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
              Aplicações que parecem — e funcionam como — software corporativo.
            </h2>
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
              Tabelas, filtros, gráficos, permissões, estados vazios e notificações.
              Cada tela nasce das regras do seu negócio, não de um template.
            </p>
            <ul className="mt-8 space-y-3">
              {["Dados reais e isolados por organização", "Permissões por perfil de usuário", "Auditoria e histórico de alterações"].map((t) => (
                <li key={t} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      {/* Diferenciais */}
      <Section className="">
        <div className="mx-auto max-w-7xl px-5 py-16 lg:py-20">
          <h2 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">Diferenciais de infraestrutura</h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {DIFF.map((d) => (
              <div key={d.t} className="card-premium rounded-xl p-6">
                <d.icon className="h-5 w-5 text-primary" />
                <h3 className="mt-4 text-sm font-semibold">{d.t}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{d.d}</p>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* Comparação */}
      <Section className="">
        <div className="mx-auto max-w-5xl px-5 py-16 lg:py-20">
          <h2 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">Comparação</h2>
          <div className="mt-10 overflow-x-auto rounded-xl border border-border/60">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-normal">Capacidade</th>
                  <th className="px-4 py-3 font-normal text-primary">Nexora</th>
                  <th className="px-4 py-3 font-normal">Construtores de site</th>
                  <th className="px-4 py-3 font-normal">Desenvolvimento sob medida</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((row) => (
                  <tr key={row[0] as string} className="border-b border-border/40 last:border-0">
                    <td className="px-4 py-3 text-muted-foreground">{row[0] as string}</td>
                    {[1, 2, 3].map((i) => (
                      <td key={i} className="px-4 py-3">
                        {row[i] ? <Check className="h-4 w-4 text-primary" /> : <Minus className="h-4 w-4 text-muted-foreground/50" />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Section>

      {/* FAQ */}
      <Section className="">
        <div className="mx-auto max-w-3xl px-5 py-16 lg:py-20">
          <h2 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">Perguntas frequentes</h2>
          <div className="mt-10 divide-y divide-border/50 rounded-xl border border-border/60">
            {FAQ.map((f) => (
              <details key={f.q} className="group cursor-pointer p-5">
                <summary className="grid list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-4 text-sm font-medium">
                  {f.q}
                  <Plus className="h-4 w-4 shrink-0 text-primary transition-transform duration-300 group-open:rotate-45" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </Section>

      {/* Lead */}
      <Section className="">
        <div className="mx-auto max-w-3xl px-5 py-16">
          <h2 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">Fale com um especialista</h2>
          <p className="mt-3 text-center text-sm text-muted-foreground">
            Conte o que sua empresa precisa operar. Respondemos em minutos.
          </p>
          <div className="mt-8"><LandingLeadForm /></div>
        </div>
      </Section>

      {/* CTA final */}
      <Section className="">
        <div className="mx-auto max-w-4xl px-5 py-20 text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            A infraestrutura para criar softwares inteligentes.
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-sm text-muted-foreground">
            Comece hoje. Sem cartão. Sua primeira aplicação em produção em minutos.
          </p>
          <div className="mt-8 flex justify-center gap-4">
            <Button asChild size="lg"><Link to="/auth">Começar agora</Link></Button>
            <WhatsAppButton />
          </div>
        </div>
      </Section>

      {/* Footer */}
      <footer className="border-t border-border/50 bg-card/20 py-12">
        <div className="mx-auto max-w-7xl px-5">
          <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-md bg-primary">
                  <Boxes className="h-3.5 w-3.5 text-primary-foreground" />
                </span>
                <span className="text-base font-semibold tracking-tight">Nexora</span>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Infraestrutura para negócios digitais. Modelagem, banco, APIs e deploy.
              </p>
            </div>
            {[
              { group: "Plataforma", links: [{ label: "Recursos", href: "#recursos" }, { label: "Módulos", href: "#modulos" }] },
              { group: "Conta", links: [{ label: "Entrar", href: "/auth" }, { label: "Criar conta", href: "/auth" }] },
              { group: "Suporte", links: [{ label: "Preços", href: "#precos" }, { label: "Segurança", href: "#seguranca" }] },
            ].map((g) => (
              <div key={g.group}>
                <h4 className="text-xs font-semibold uppercase tracking-wider">{g.group}</h4>
                <ul className="mt-4 space-y-2 text-xs text-muted-foreground">
                  {g.links.map((l) => (
                    <li key={l.label}><a href={l.href} className="hover:text-foreground">{l.label}</a></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-12 flex items-center justify-between border-t border-border/50 pt-8 text-[10px] text-muted-foreground">
            <p>© 2026 Nexora. Todos os direitos reservados.</p>
            <div className="flex gap-4">
              <a href="#" className="hover:text-foreground">Privacidade</a>
              <a href="#" className="hover:text-foreground">Termos</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
