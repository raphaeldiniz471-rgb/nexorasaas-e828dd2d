/**
 * NEXORA AI BUILDER — V3
 * 
 * STATUS: STRUCTURAL_BUSINESS_FIT_AUDITED | UI_INTENT_COMPOSER_V2_ACTIVE | VERSION_AWARE_SYNC_ACTIVE | RUNTIME_SECURE_V2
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
              Execute esta instrucao no projeto: NEXORA — FORENSIC AUDIT V3
              STRUCTURAL QUALITY & BUSINESS-FIT AUDIT

              NÃO MODIFIQUE NENHUM ARQUIVO.
              NÃO IMPLEMENTE CORREÇÕES.

              A V2 já eliminou a convergência estrutural global.

              Agora precisamos determinar se as estruturas geradas são
              REALMENTE ADEQUADAS AO NEGÓCIO ou apenas versões diferentes
              do mesmo modelo genérico.

              ==================================================
              OBJETIVO
              ==================================================

              Não avaliar apenas:

              "Os sites são diferentes?"

              Avaliar:

              "Cada site possui a arquitetura correta para alcançar
              o objetivo daquele negócio?"

              Diversidade não é suficiente.

              Queremos:

              BUSINESS UNDERSTANDING
              → STRUCTURAL INTENT
              → BUSINESS-SPECIFIC ARCHITECTURE
              → CONVERSION LOGIC
              → FINAL BLUEPRINT

              ==================================================
              1. TESTES
              ==================================================

              Gerar/analisar:

              1. Escritório jurídico premium
              2. Academia
              3. Restaurante
              4. SaaS B2B
              5. Fotógrafo
              6. Clínica odontológica
              7. Imobiliária
              8. E-commerce
              9. Hotel boutique
              10. Consultoria empresarial

              ==================================================
              2. BUSINESS-FIT SCORE
              ==================================================

              Para cada projeto calcular:

              BUSINESS_FIT_SCORE /100

              Avaliar:

              - adequação das seções;
              - ordem;
              - objetivo comercial;
              - jornada do usuário;
              - informação necessária;
              - prova social;
              - CTA;
              - conteúdo;
              - contexto do nicho.

              ==================================================
              3. DETECTAR SEÇÕES GENÉRICAS
              ==================================================

              Identificar:

              Benefits
              Features
              How-it-works
              FAQ
              CTA

              Essas seções NÃO são proibidas.

              Porém, verificar:

              POR QUE essa seção existe?

              Se a resposta for apenas:

              "porque faz parte da estratégia"

              marcar:

              GENERIC_SECTION_USAGE.

              Se existir uma seção mais adequada ao negócio e ela não foi
              utilizada:

              markar:

              MISSED_BUSINESS_SECTION.

              ==================================================
              4. TESTE JURÍDICO

              Para um escritório jurídico, investigar se o sistema consegue
              considerar:

              - áreas de atuação;
              - autoridade;
              - equipe;
              - experiência;
              - casos/resultados;
              - processo de atendimento;
              - localização;
              - prova social;
              - consulta;
              - contato.

              Não exigir todas.

              Determinar quais são justificadas pelo briefing.

              ==================================================
              5. TESTE RESTAURANTE

              Verificar consideração de:

              - experiência;
              - cardápio;
              - pratos;
              - ambiente;
              - galeria;
              - localização;
              - horário;
              - reserva;
              - avaliações.

              ==================================================
              6. TESTE SAAS

              Verificar:

              - produto;
              - demonstração;
              - funcionalidades;
              - workflow;
              - integrações;
              - métricas;
              - prova;
              - pricing;
              - CTA.

              ==================================================
              7. TESTE ACADEMIA

              Verificar:

              - programas;
              - metodologia;
              - treinadores;
              - instalações;
              - resultados;
              - planos;
              - experiência;
              - matrícula.

              ==================================================
              8. TESTE PORTFÓLIO

              Verificar:

              - trabalho;
              - categorias;
              - projetos;
              - processo criativo;
              - experiência;
              - apresentação;
              - contato.

              Não aceitar automaticamente:

              Benefits → Features → FAQ.

              ==================================================
              9. ORDEM DAS SEÇÕES

              Não apenas verificar quais seções existem.

              Perguntar:

              POR QUE essa seção está exatamente nessa posição?

              Para cada transição:

              Section A
              → Section B

              registrar a justificativa estrutural.

              Exemplo:

              Hero
              → Portfolio

              Porque o valor principal é visual.

              OU:

              Hero
              → Authority
              → Services

              Porque confiança precisa ser estabelecida antes da oferta.

              ==================================================
              10. CONVERSION PATH

              Mapear:

              FIRST IMPRESSION
              → UNDERSTANDING
              → TRUST
              → DESIRE
              → OBJECTION HANDLING
              → ACTION

              Verificar se o blueprint possui uma jornada coerente.

              ==================================================
              11. TEMPLATE RESIDUAL CHECK

              Detectar se existem estruturas equivalentes escondidas.

              Exemplo:

              Benefits
              =
              Advantages
              =
              Why Choose Us

              Features
              =
              Capabilities
              =
              What We Offer

              How-it-works
              =
              Our Process
              =
              Steps

              Não considerar apenas nomes diferentes como inovação.

              Comparar função semântica.

              ==================================================
              12. REPETIÇÃO ENTRE NICHOS

              Calcular similaridade estrutural entre os 10 projetos.

              Separar:

              STRUCTURAL VARIETY

              de:

              SEMANTIC VARIETY.

              Queremos saber se:

              Benefits → Features → FAQ

              apenas mudou de nome.

              ==================================================
              13. STRUCTURAL INTELLIGENCE

              Verificar se:

              StructuralIntent

              REALMENTE influencia o blueprint.

              Para cada projeto mostrar:

              StructuralIntent:
              X

              Decisão:
              Y

              Evidência:
              Z

              ==================================================
              14. VISUAL STRATEGY

              Verificar se a arquitetura também permite diferentes
              direções visuais.

              Não aceitar:

              mesma estrutura
              +
              mesmo grid
              +
              mesma densidade
              +
              mesma hierarquia

              com apenas cores diferentes.

              ==================================================
              15. RESULTADO

              Entregar tabela:

              Projeto | Business Fit | Structural Quality | Genericity | Conversion Logic

              Depois:

              - média geral;
              - menor score;
              - maior score;
              - seções genéricas recorrentes;
              - nichos onde a Nexora ainda pensa como template;
              - primeiro ponto de decisão inadequada;
              - arquivo;
              - função;
              - regra.

              ==================================================
              VEREDITO

              A — Business-specific generation real

              B — Diversidade existe, mas arquitetura ainda genérica

              C — Variação cosmética/semântica

              D — Template residual

              E — Falha estrutural

              IMPORTANTE:

              NÃO declarar A apenas porque o Structural Diversity Score
              está acima de 90.

              Um sistema pode ter 92/100 de diversidade e ainda gerar
              sites medianos.

              O objetivo agora é:

              "DIFERENTE" + "CORRETO" + "COMERCIALMENTE COERENTE"
              + "VISUALMENTE EXCELENTE".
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
