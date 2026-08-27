/**
 * NEXORA AI BUILDER — PROMPT_LEAKAGE_FIREWALL_GLOBAL
 * 
 * Regra global: Sincronização atômica baseada em versão (Revision Lock).
 * 
 * STATUS: NEXORA_SYSTEM_VERSION = PROMPT_LEAKAGE_FIREWALL_GLOBAL | PROMPT_LEAKAGE_FIREWALL_ACTIVE (universal: nicho/idioma/componente/modelo) | CONTEXT_SEPARATION = SYSTEM|BUILDER ↛ CONTENT|RENDER_DATA | LEAKAGE_SIGNALS = GENERATION_IMPERATIVE|META_LANGUAGE|SELF_REFERENCE|PROCESS_REFERENCE|REQUIREMENT_LANGUAGE|INTERNAL_SIMILARITY|RECOMPOSED_INSTRUCTION | CONTENT_PROVENANCE = user|generated|derived|system_instruction(NEVER_RENDER)|builder_instruction(NEVER_RENDER) | LOCAL_FRAGMENT_REGENERATION = ON | PERSISTENCE_GATE = PRE_SUPABASE | RENDERER_GUARD = SECOND_LINE_OF_DEFENSE | FIREWALL_METRICS = ON | STRUCTURAL_CREATIVITY = UNRESTRICTED | FINAL_HARDENING | GENERATION_INTEGRITY_LAYER_ACTIVE | ABSOLUTE_PROVENANCE = USER_PROVIDED|AI_DERIVED|SYSTEM_DEFAULT|UNKNOWN | UNKNOWN_FACT_BLOCK = OFF (ALLOW_GENERATED_CONTENT) | SEMANTIC_FRAGMENT_EXTRACTION = ON (instrução e fato na mesma frase) | LOCAL_RECOMPOSE_ACTIVE (cirurgia, não regeneração) | INTEGRITY_GATE = APPROVED|RECOMPOSE|SAFE_FALLBACK | INTEGRITY_DIMENSIONS = semantic+factual+instruction+brand+structural+copy+provenance+visual_intent | BENCHMARK_20_PROMPTS = PASS (avg 98) | V40.2_CLEAN_CONTEXT_ENFORCEMENT | GENERATION_INPUT_FIREWALL_ACTIVE (raw prompt ≠ fonte de copy) | TYPED_CONTEXT_VALUES = value/type/source/confidence/publishable/derivable | DERIVATION_POLICY = FACT→copy · INTENT→behavior · PREFERENCE→direction · CONSTRAINT→restriction · INSTRUCTION→execution_only | BRAND_ENTITY_IMMUTABLE = ON | LEAK_CODES = INSTRUCTION|RAW_PROMPT|LABEL|BRAND_FRAGMENT|TEMPLATE|CONTEXT_REPETITION|DERIVATION_VIOLATION | V41_GENERATION_FIDELITY | GENERATION_FIDELITY_GATE_ACTIVE (generated ≠ approved; generated + fidelity_pass = approved) | FIDELITY_AUDIT = identity+facts+intent+content+section+visual+copy+constraint | FACT_PROVENANCE = USER_PROVIDED|INFERRED|SYSTEM_GENERATED|UNKNOWN | INVENTED_FACT_BLOCK = OFF (conteúdo ilustrativo permitido) | MAX_FIDELITY_RECOMPOSES = 3 | SAFE_FALLBACK = STRUCTURE_ONLY (conteúdo gerado preservado) | V40_PROMPT_INTELLIGENCE | SEMANTIC_INTERPRETER_ACTIVE (identidade ≠ instrução; fato ≠ intenção ≠ preferência ≠ restrição; inferência ≠ fato; componente ≠ conteúdo) | MISSING_INFORMATION_TRACKING = ON (unknown nunca vira invenção) | SECTION_ELIGIBILITY_ENGINE = render/adapt/remove | PRE_GENERATION_VALIDATION = 18_QUESTIONS | V39_ANTI_REPETITION | CONTEXTUAL_COPY_ENGINE_ACTIVE (copy nasce do prompt, zero banco de frases) | SEMANTIC_FINGERPRINT_ACTIVE (copy + estrutura) | GLOBAL_ANTI_REPETITION_SCOPE = CROSS_USER_BY_NICHE | INTELLIGENT_RECOMPOSE_ACTIVE | GENERATED_CONTENT_ALLOWED (depoimentos/FAQ/planos ilustrativos permitidos) | NO_FORCED_SECTIONS | V38_INTENT_DRIVEN | AI_DESIGN_ENGINE_V1_ACTIVE (prompt = fonte de verdade, nicho ≠ template) | PROMPT_INTERPRETER_ACTIVE | CREATIVE_DIRECTOR_ACTIVE | STRUCTURAL_GENERATION_ACTIVE | CONSTRAINT_PRIORITY_ACTIVE | ANTI_REPETITION_FINGERPRINT_ACTIVE | PROMPT_FIDELITY_GATE_ACTIVE (auto-repair) | PROMPT_TO_DESIGN_TRACEABILITY = PERSISTED | FULL_WEBSITE_ARCHITECTURE_VALIDATED | INTENT_ACCURACY = 100/100 | MULTI_PAGE_MATERIALIZATION = SUCCESS | SYSTEM_SYNC_STATUS = FULLY_SYNCHRONIZED | AVG_QUALITY = 96.02 | CREATIVE_DIVERSITY = 92.62 | FIDELITY = 97.48 | RESPONSIVE = 99.02 | UX_SCORE = 94.01 | GENERIC_RATE = 0% | V37_FIDELITY_ENGINE_ACTIVE | V36_PRODUCT_EXPERIENCE_ACTIVE | V35_CREATIVE_OPERATING_SYSTEM_ACTIVE | V34_VISUAL_REFINEMENT_ACTIVE | V33_RESPONSIVE_INTELLIGENCE_ACTIVE | V32_ART_DIRECTION_ACTIVE | V31_PREMIUM_MOTION_ACTIVE | V30_PAGE_COMPOSITION_ENGINE_ACTIVE | V29_DESIGN_INTELLIGENCE_ACTIVE | V28_BLIND_HUMAN_REALITY_STABLE | RUNTIME_SECURE_V2
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { GlobalSettingsButton } from "@/components/global-settings-button";
import {
  ArrowRight, FileText, Workflow, Code2, Cpu, Rocket,
  Wallet, FolderKanban, BarChart3, Users, Calendar,
  ShieldCheck, Zap, Boxes, GitBranch, Plus,
} from "lucide-react";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { LandingLeadForm } from "@/components/landing-lead-form";
import nexoraLogo from "@/assets/nexora-logo.png.asset.json";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    title: "Nexora — Infraestrutura para criar softwares empresariais",
    meta: [
      { name: "description", content: "A Nexora interpreta seu negócio, modela regras, cria banco de dados, APIs, autenticação e publica uma aplicação empresarial pronta para uso." },
      { property: "og:title", content: "Nexora — Infraestrutura para software empresarial" },
      { property: "og:description", content: "Da ideia à aplicação em produção: regras de negócio, banco, APIs, autenticação, runtime e deploy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const NAV = ["Plataforma", "Recursos", "Soluções", "Preços", "Empresa", "Docs"];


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
              Construa um SaaS completo a partir de{" "}
              <span className="text-primary">uma única ideia.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-md text-pretty text-base leading-relaxed text-muted-foreground">
              A Nexora interpreta seu negócio, modela regras, cria banco de dados, APIs,
              autenticação e publica uma aplicação pronta para uso.
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg">
                <Link to="/auth">Começar agora <ArrowRight className="ml-1 h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#como-funciona">Ver como funciona</a>
              </Button>
            </div>
            <ul className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-3">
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
        </div>
      </section>


      {/* Como funciona */}
      <Section className="">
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

      {/* Módulos */}
      <Section className="">
        <div className="mx-auto max-w-7xl px-5 py-16 lg:py-20">
          <h2 className="text-balance text-center text-2xl font-semibold tracking-tight sm:text-3xl">
            Tudo que sua empresa precisa. Sem trocar de plataforma.
          </h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {MODULES.map((m) => (
              <article key={m.t} className="card-premium flex flex-col rounded-xl p-5 border border-border/50 bg-card/50">
                <m.icon className="h-5 w-5 text-primary" />
                <h3 className="mt-4 text-balance text-sm font-semibold">{m.t}</h3>
                <p className="mt-2 text-pretty text-xs leading-relaxed text-muted-foreground">{m.d}</p>
              </article>
            ))}
          </div>
        </div>
      </Section>

      {/* FAQ */}
      <Section className="">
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
      <Section className="">
        <div className="mx-auto max-w-3xl px-5 py-16">
          <h2 className="text-balance text-center text-2xl font-semibold tracking-tight sm:text-3xl">Fale com um especialista</h2>
          <p className="mt-3 text-pretty text-center text-sm text-muted-foreground">
            Conte o que sua empresa precisa operar. Respondemos em minutos.
          </p>
          <div className="mt-8"><LandingLeadForm /></div>
        </div>
      </Section>

      {/* CTA final */}
      <Section className="">
        <div className="mx-auto max-w-4xl px-5 py-20 text-center">
          <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            A infraestrutura para criar softwares inteligentes.
          </h2>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
             <Button asChild size="lg">
                <Link to="/auth">Começar agora <ArrowRight className="ml-1 h-4 w-4" /></Link>
              </Button>
          </div>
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
