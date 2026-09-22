import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { GlobalSettingsButton } from "@/components/global-settings-button";
import { LandingLeadForm } from "@/components/landing-lead-form";
import { ProductPreview } from "@/components/landing/product-preview";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { supabase } from "@/integrations/supabase/client";
import nexoraLogo from "@/assets/nexora-logo.png.asset.json";
import heroScene from "@/assets/nexora-hero-cinematic.jpg";
import ideaScene from "@/assets/nexora-idea-landscape.jpg";
import closingScene from "@/assets/nexora-closing-cinematic.jpg";
import {
  ArrowDown, ArrowRight, Blocks, Check, ChevronRight, CircleUserRound, Clock3,
  FileText, FolderKanban, Globe2, History, KeyRound, Layers3, LayoutDashboard,
  LockKeyhole, Menu, MessageSquareText, Palette, Plus, Rocket, ShieldCheck,
  Sparkles, UsersRound, WalletCards, Workflow, X,
} from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Nexora — Transforme suas ideias em projetos reais" },
      { name: "description", content: "Crie, organize, desenvolva e publique projetos, sites e experiências digitais em um único espaço com a Nexora." },
      { property: "og:title", content: "Nexora — Transforme suas ideias em projetos reais" },
      { property: "og:description", content: "Uma plataforma completa para criar, organizar, executar e evoluir projetos reais." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://mynexora.org/" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Nexora — Transforme suas ideias em projetos reais" },
      { name: "twitter:description", content: "Criação, organização e execução em um só lugar." },
    ],
    links: [{ rel: "canonical", href: "https://mynexora.org/" }],
  }),
});

const PRODUCT_MODULES = [
  [Globe2, "Sites"], [FileText, "Páginas"], [Palette, "Criativos"], [FolderKanban, "Projetos"],
  [MessageSquareText, "Assistente"], [Blocks, "Ferramentas"], [Layers3, "Organização"], [WalletCards, "Financeiro"],
] as const;

const BENEFITS = [
  [Clock3, "Economia de tempo", "Planejamento, criação, edição e publicação permanecem no mesmo fluxo."],
  [Layers3, "Centralização", "Projetos, páginas, recursos e histórico ficam conectados ao mesmo contexto."],
  [Rocket, "Mais produtividade", "Você avança da intenção à entrega sem reconstruir o trabalho em ferramentas separadas."],
  [FolderKanban, "Organização", "Workspaces mantêm projetos, recursos, pessoas e versões acessíveis."],
  [Blocks, "Menos ferramentas", "Criação, gestão, Assistente e recursos financeiros convivem no mesmo ambiente."],
  [History, "Evolução contínua", "Projetos publicados continuam disponíveis para ajustes e novas versões."],
  [CircleUserRound, "Autonomia", "Fluxos guiados ajudam você a executar sem depender de conhecimento técnico para começar."],
  [Sparkles, "Criação profissional", "Sites, páginas, aplicações e criativos nascem em estruturas editáveis."],
] as const;

const FLOW = [
  ["01", "Ideia", "Você descreve o que precisa e define o objetivo."],
  ["02", "Planejamento", "A Nexora organiza o melhor caminho para o projeto."],
  ["03", "Criação", "Conteúdo, estrutura e visual começam a ganhar forma."],
  ["04", "Edição", "Você revisa e ajusta cada detalhe no mesmo ambiente."],
  ["05", "Publicação", "A versão aprovada segue para publicação."],
  ["06", "Evolução", "O histórico permanece disponível para continuar melhorando."],
] as const;

const FAQ = [
  ["O que é a Nexora?", "Uma plataforma para criar, organizar e desenvolver projetos digitais em um único ambiente."],
  ["Como começo a usar?", "Crie sua conta, escolha o que deseja construir e descreva sua necessidade."],
  ["Quais recursos estão disponíveis?", "Projetos, workspaces, sites, páginas, aplicações, criativos, Assistente, publicação, planos, créditos e recursos financeiros."],
  ["Quais são os planos?", "Há opções Free, Pro e Pro+. As condições atuais aparecem na área de Planos."],
  ["Como funciona a segurança dos meus dados?", "A plataforma usa autenticação, isolamento de dados, permissões de workspace e registros de atividade."],
  ["Como criar um projeto?", "Depois de entrar, escolha o tipo de entrega, descreva o projeto e siga o fluxo de criação e edição."],
  ["Posso usar no celular?", "Sim. A área pública e os principais fluxos do produto se adaptam a telas menores."],
  ["A Nexora funciona para equipes?", "Sim. Workspaces permitem convidar colaboradores e organizar acessos por papéis e permissões."],
] as const;

function Brand() {
  return <a href="#inicio" className="nx-c-brand" aria-label="Nexora — início"><img src={nexoraLogo.url} alt="" /><span>Nexora</span></a>;
}

function PrimaryCta({ authenticated = false }: { authenticated?: boolean }) {
  return <Button asChild className="nx-c-primary"><Link to={authenticated ? "/area" : "/auth"}>{authenticated ? "Ir para a Nexora" : "Começar gratuitamente"}<ArrowRight /></Link></Button>;
}

function Landing() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => active && setAuthenticated(Boolean(data.session)));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setAuthenticated(Boolean(session)));
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  return (
    <div className="nx-cinema">
      <header className="nx-c-header">
        <div className="nx-c-nav">
          <Brand />
          <nav className="nx-c-desktop-links" aria-label="Navegação principal">
            <a href="#inicio">Início</a><a href="#plataforma">Recursos</a><a href="#beneficios">Soluções</a><Link to="/planos">Preços</Link><a href="#faq">Sobre</a>
          </nav>
          <div className="nx-c-actions"><GlobalSettingsButton align="right" /><Button asChild variant="ghost" size="sm"><Link to={authenticated ? "/area" : "/auth"}>{authenticated ? "Minha área" : "Entrar"}</Link></Button><PrimaryCta authenticated={authenticated} /></div>
          <Button variant="ghost" size="icon" className="nx-c-menu" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"} onClick={() => setMenuOpen((value) => !value)}>{menuOpen ? <X /> : <Menu />}</Button>
        </div>
        {menuOpen && <nav className="nx-c-mobile-links" aria-label="Navegação móvel">{[["Início","#inicio"],["Recursos","#plataforma"],["Soluções","#beneficios"],["Como funciona","#como-funciona"],["Dúvidas","#faq"]].map(([label,href]) => <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}<ChevronRight /></a>)}<PrimaryCta authenticated={authenticated} /></nav>}
      </header>

      <main className="nx-c-journey">
        <section id="inicio" className="nx-c-hero">
          <img className="nx-c-scene" src={heroScene} width={1920} height={1080} alt="Espaço de trabalho Nexora com laptop e celular" fetchPriority="high" />
          <div className="nx-c-shade" />
          <div className="nx-c-shell nx-c-hero-grid">
            <div className="nx-c-hero-copy">
              <p className="nx-c-kicker">Plataforma completa</p>
              <h1>Transforme suas ideias em projetos <em>reais.</em></h1>
              <p>Crie, organize e desenvolva seus projetos em um único espaço, com ferramentas inteligentes trabalhando junto com você.</p>
              <div className="nx-c-cta-row"><PrimaryCta authenticated={authenticated} /><Button asChild variant="outline" className="nx-c-secondary"><a href="#plataforma">Conhecer a Nexora</a></Button></div>
            </div>
            <div className="nx-c-hero-ui" aria-label="Interface real da área de projetos Nexora"><ProductPreview /></div>
          </div>
          <div className="nx-c-capability-strip">{PRODUCT_MODULES.slice(0,4).map(([Icon,label]) => <div key={label}><Icon/><span><strong>{label}</strong><small>{label === "Sites" ? "Crie sites profissionais" : label === "Páginas" ? "Páginas para cada objetivo" : label === "Criativos" ? "Materiais organizados" : "Tudo em um só lugar"}</small></span></div>)}</div>
          <a className="nx-c-scroll" href="#ideia"><ArrowDown/><span>Role para descobrir</span></a>
        </section>

        <section id="ideia" className="nx-c-idea">
          <img className="nx-c-scene" src={ideaScene} width={1920} height={1080} alt="Pessoa observando uma paisagem ampla no início de uma jornada" loading="lazy" />
          <div className="nx-c-shade" />
          <div className="nx-c-shell"><ScrollReveal><p className="nx-c-kicker">Do pensamento à realidade</p><h2>Uma ideia é<br/>apenas o <em>começo.</em></h2><p>A Nexora ajuda você a transformar essa ideia em algo real, com ferramentas completas, fluxos organizados e tudo o que você precisa em um só lugar.</p></ScrollReveal></div>
        </section>

        <section id="plataforma" className="nx-c-platform nx-c-panel">
          <div className="nx-c-shell"><ScrollReveal className="nx-c-platform-grid">
            <div><p className="nx-c-kicker">O que é a Nexora?</p><h2>Mais do que ferramentas.<br/><em>Uma plataforma completa.</em></h2><p>A Nexora reúne criação e gestão para você transformar ideias em entregas reais sem alternar entre vários ambientes.</p><div className="nx-c-cta-row"><Button asChild className="nx-c-primary"><a href="#beneficios">Conhecer a Nexora<ArrowRight/></a></Button></div></div>
            <div className="nx-c-device-stage"><ProductPreview /><div className="nx-c-phone"><strong>Nexora</strong><span>Seu projeto, sempre com você.</span>{PRODUCT_MODULES.slice(0,6).map(([Icon,label]) => <small key={label}><Icon/>{label}</small>)}</div></div>
          </ScrollReveal><div className="nx-c-mantra"><span>Crie</span><i/><span>Organize</span><i/><span>Execute</span><i/><span>Evolua</span></div></div>
        </section>

        <section id="beneficios" className="nx-c-results nx-c-panel">
          <div className="nx-c-shell"><ScrollReveal className="nx-c-results-top"><div><p className="nx-c-kicker">03. O que você ganha</p><h2>Mais do que ferramentas.<br/><em>É resultado.</em></h2><p>A Nexora foi criada para simplificar o dia a dia, preservar o contexto dos projetos e dar clareza ao que realmente importa.</p><div className="nx-c-cta-row"><PrimaryCta authenticated={authenticated} /><Button asChild variant="ghost"><a href="#como-funciona">Conhecer os recursos<ArrowRight/></a></Button></div></div><div className="nx-c-results-product"><ProductPreview /></div></ScrollReveal>
          <ScrollReveal className="nx-c-benefits"><div className="nx-c-benefits-intro"><p className="nx-c-kicker">Benefícios</p><h3>Tudo o que você precisa para ir mais longe.</h3><p>Criação, organização e praticidade em um fluxo simples e conectado.</p></div><div className="nx-c-benefit-grid">{BENEFITS.map(([Icon,title,text]) => <article key={title}><span><Icon/></span><h3>{title}</h3><p>{text}</p></article>)}</div></ScrollReveal></div>
        </section>

        <section id="como-funciona" className="nx-c-practice nx-c-panel">
          <div className="nx-c-practice-hero"><img className="nx-c-scene" src={heroScene} width={1920} height={1080} alt="Nexora em uso em um ambiente profissional" loading="lazy" /><div className="nx-c-shade"/><div className="nx-c-shell"><ScrollReveal><p className="nx-c-kicker">04. Fluxo de trabalho</p><h2>Veja a Nexora<br/><em>funcionando na prática.</em></h2><p>Do primeiro comando ao resultado final, a Nexora acompanha o projeto em todas as etapas.</p><PrimaryCta authenticated={authenticated}/></ScrollReveal></div></div>
          <div className="nx-c-shell"><ol className="nx-c-flow">{FLOW.map(([n,title,text],index) => <li key={title}><span>{n}</span><strong>{title}</strong><p>{text}</p>{index < FLOW.length - 1 && <ArrowRight/>}</li>)}</ol>
          <div className="nx-c-duo"><ScrollReveal className="nx-c-assistant"><div><p className="nx-c-kicker">Assistente Nexora</p><h3>Seu parceiro em todas as etapas do processo.</h3><p>Ajuda a planejar, criar, organizar, pesquisar e resolver dúvidas dentro do contexto do seu trabalho.</p></div><div className="nx-c-assistant-ui"><header><MessageSquareText/><strong>Assistente Nexora</strong></header><p className="is-user">Quero criar uma página de vendas para meu produto.</p><p><strong>Vamos organizar o foco, o conteúdo e as próximas etapas.</strong></p><div>Digite sua mensagem… <ArrowRight/></div></div></ScrollReveal>
          <ScrollReveal className="nx-c-experience"><div><p className="nx-c-kicker">Experiência premium</p><h3>Tudo foi pensado para você trabalhar melhor.</h3><ul><li><Check/>Interface organizada</li><li><Check/>Navegação rápida e intuitiva</li><li><Check/>Projetos e histórico conectados</li><li><Check/>Colaboração com permissões</li></ul></div><div className="nx-c-mini-product"><ProductPreview compact/></div></ScrollReveal></div></div>
        </section>

        <section className="nx-c-closing-hero">
          <img className="nx-c-scene" src={closingScene} width={1920} height={1080} alt="Laptop Nexora sobre uma mesa em um ambiente profissional" loading="lazy" /><div className="nx-c-shade"/><div className="nx-c-shell"><ScrollReveal><p className="nx-c-kicker">Agora é com você</p><h2>Agora transforme<br/>sua próxima ideia<br/><em>em realidade.</em></h2><p>A Nexora está pronta para ajudar a criar, organizar, executar e evoluir seus projetos.</p><div className="nx-c-cta-row"><PrimaryCta authenticated={authenticated}/><Button asChild variant="outline" className="nx-c-secondary"><a href="#faq">Conhecer a Nexora</a></Button></div></ScrollReveal></div>
        </section>

        <section className="nx-c-unify nx-c-panel"><div className="nx-c-shell"><ScrollReveal className="nx-c-unify-grid"><div><p className="nx-c-kicker">Mais simplicidade. Mais resultados.</p><h2>Várias ferramentas te prendem. A Nexora te liberta.</h2><p>Centralize o que você precisa para criar e gerenciar seus projetos em um único ambiente.</p><div className="nx-c-module-list">{PRODUCT_MODULES.map(([Icon,label]) => <span key={label}><Icon/>{label}</span>)}</div></div><div className="nx-c-compare"><div><strong>Várias ferramentas</strong><small>Várias abas. Vários processos. Vários logins.</small><span>Canva</span><span>Documentos</span><span>Organizadores</span><span>Outras ferramentas</span></div><ArrowRight/><div className="is-nexora"><Brand/><small>Um ecossistema completo para seus projetos.</small>{PRODUCT_MODULES.slice(0,7).map(([Icon,label]) => <span key={label}><Icon/>{label}</span>)}</div></div></ScrollReveal></div></section>

        <section id="faq" className="nx-c-faq nx-c-panel"><div className="nx-c-shell"><ScrollReveal className="nx-c-faq-grid"><div><p className="nx-c-kicker">Perguntas frequentes</p><h2>Tire suas dúvidas sobre a Nexora.</h2><p>Respostas diretas para você entender como começar e trabalhar dentro da plataforma.</p></div><div className="nx-c-faq-list">{FAQ.map(([question,answer]) => <details key={question}><summary>{question}<Plus/></summary><p>{answer}</p></details>)}</div></ScrollReveal>
        <ScrollReveal className="nx-c-contact"><div><p className="nx-c-kicker">Converse com a Nexora</p><h3>Tem um projeto específico em mente?</h3></div><LandingLeadForm/></ScrollReveal>
        <ScrollReveal className="nx-c-last"><p className="nx-c-kicker">Pronto para começar?</p><h2>Sua próxima ideia<br/>pode começar agora.</h2><p>Entre na Nexora e transforme suas ideias em projetos reais.</p><PrimaryCta authenticated={authenticated}/><small>Sem complicação. Entre, escolha o que deseja criar e comece.</small></ScrollReveal></div></section>
      </main>

      <footer className="nx-c-footer"><Brand/><p>Crie. Organize. Execute. Evolua.</p><nav aria-label="Links legais"><Link to="/privacy">Privacidade</Link><Link to="/terms">Termos</Link><Link to="/planos">Planos</Link></nav><small>© {new Date().getFullYear()} Nexora.</small></footer>
      <WhatsAppButton />
    </div>
  );
}
