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
import authLandscape from "@/assets/nexora-auth-landscape.webp.asset.json";
import {
  ArrowDown, ArrowRight, Blocks, Check, ChevronRight, CircleUserRound, Clock3,
  FileText, FolderKanban, Globe2, History, KeyRound, Layers3, LayoutDashboard,
  LockKeyhole, Menu, MessageSquareText, Palette, Plus, Rocket, ShieldCheck,
  Sparkles, UsersRound, WalletCards, Workflow, X, Brain, CalendarDays, Zap, Target,
} from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Nexora — Uma inteligência para tudo o que você quer realizar" },
      { name: "description", content: "Aprenda, organize, crie, automatize, planeje e acompanhe seus objetivos com uma inteligência ao seu lado." },
      { property: "og:title", content: "Nexora — Uma inteligência para tudo o que você quer realizar" },
      { property: "og:description", content: "Você pensa. A Nexora ajuda a transformar em ação." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://mynexora.org/" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Nexora — Uma inteligência para tudo o que você quer realizar" },
      { name: "twitter:description", content: "Você pensa. A Nexora ajuda a transformar em ação." },
    ],
    links: [
      { rel: "canonical", href: "https://mynexora.org/" },
      { rel: "preload", as: "image", href: authLandscape.url, fetchpriority: "low" },
    ],
  }),
});

const PRODUCT_MODULES = [
  [Globe2, "Sites"], [FileText, "Páginas"], [Palette, "Criativos"], [FolderKanban, "Projetos"],
  [MessageSquareText, "Assistente"], [Blocks, "Ferramentas"], [Layers3, "Organização"], [WalletCards, "Financeiro"],
] as const;

const BENEFITS = [
  [Brain, "Aprenda no seu ritmo", "Converse com a Nexora. Pergunte, explore, pratique e revise. Crie planos de estudo e avance no seu ritmo."],
  [Zap, "Automatize processos", "Defina o que deve acontecer, escolha quando e configure as condições. Você decide como funciona; a Nexora cuida do processo."],
  [CalendarDays, "Organize compromissos", "Coloque tarefas, datas, rotinas e planos no calendário e configure lembretes. Menos coisas para lembrar; mais atenção ao agora."],
  [WalletCards, "Entenda suas finanças", "Organize entradas, saídas, gastos e objetivos. Clareza para entender o presente; organização para construir o futuro."],
  [Rocket, "Desenvolva suas ideias", "Comece com uma intenção e transforme-a em plano, projeto, execução e acompanhamento."],
  [Target, "Avance nos objetivos", "Organize o que precisa acontecer, acompanhe seu progresso e mantenha aquilo que importa em movimento."],
  [Layers3, "Conecte as áreas", "Planos, tarefas, projetos, automações, calendário e organização financeira podem trabalhar no mesmo contexto."],
  [CircleUserRound, "Continue no controle", "Você escolhe, cria e decide. A Nexora existe para ampliar o que você consegue fazer."],
] as const;

const FLOW = [
  ["01", "Ideia", "Você traz a intenção, mesmo sem ter tudo planejado."],
  ["02", "Plano", "A intenção ganha um caminho claro e organizado."],
  ["03", "Projeto", "O próximo passo se transforma em algo concreto."],
  ["04", "Execução", "Você coloca o plano em movimento e continua decidindo."],
  ["05", "Acompanhamento", "O progresso permanece visível ao longo do caminho."],
  ["06", "Evolução", "Você revisa, ajusta e continua avançando."],
] as const;

const FAQ = [
  ["O que é a Nexora?", "Uma inteligência que acompanha diferentes momentos da sua vida e ajuda a transformar intenções em próximos passos, planos e ações."],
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
  return <Button asChild className="nx-c-primary"><Link to={authenticated ? "/dashboard" : "/auth"} preload="render">{authenticated ? "Ir para a Nexora" : "Começar gratuitamente"}<ArrowRight /></Link></Button>;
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
      <div className="nx-c-continuous-scene" aria-hidden="true" />
      <header className="nx-c-header">
        <div className="nx-c-nav">
          <Brand />
          <nav className="nx-c-desktop-links" aria-label="Navegação principal">
            <a href="#inicio">Início</a><a href="#plataforma">Recursos</a><a href="#beneficios">Soluções</a><Link to="/planos">Preços</Link><a href="#faq">Sobre</a>
          </nav>
          <div className="nx-c-actions"><GlobalSettingsButton align="right" /><Button asChild variant="ghost" size="sm"><Link to={authenticated ? "/dashboard" : "/auth"} preload="render">{authenticated ? "Minha área" : "Entrar"}</Link></Button><PrimaryCta authenticated={authenticated} /></div>
          <Button variant="ghost" size="icon" className="nx-c-menu" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"} onClick={() => setMenuOpen((value) => !value)}>{menuOpen ? <X /> : <Menu />}</Button>
        </div>
        {menuOpen && <nav className="nx-c-mobile-links" aria-label="Navegação móvel">{[["Início","#inicio"],["Recursos","#plataforma"],["Soluções","#beneficios"],["Como funciona","#como-funciona"],["Dúvidas","#faq"]].map(([label,href]) => <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}<ChevronRight /></a>)}<PrimaryCta authenticated={authenticated} /></nav>}
      </header>

      <main className="nx-c-journey">
        <section id="inicio" className="nx-c-hero">
          <div className="nx-c-shade" />
          <div className="nx-c-shell nx-c-hero-grid">
            <div className="nx-c-hero-copy">
              <p className="nx-c-kicker">Nexora</p>
              <h1>Uma inteligência para tudo o que você quer <em>realizar.</em></h1>
              <p>Aprenda mais rápido. Organize sua vida. Crie seus projetos. Automatize tarefas. Acompanhe seus objetivos. Entenda melhor suas finanças.</p>
              <p>Tenha uma inteligência ao seu lado para pensar, planejar e agir — em um só lugar.</p>
              <div className="nx-c-cta-row"><PrimaryCta authenticated={authenticated} /></div>
              <small className="nx-c-microcopy">Crie sua conta. Conte o que você precisa. Comece a partir daí.</small>
            </div>
            <div className="nx-c-hero-ui" aria-label="Interface real da área de projetos Nexora"><ProductPreview /></div>
          </div>
          <div className="nx-c-capability-strip">{[[Brain,"Aprender","Explore e pratique"],[Layers3,"Organizar","Coloque cada coisa no lugar"],[Rocket,"Criar","Transforme ideias em projetos"],[Zap,"Automatizar","Configure processos úteis"]].map(([Icon,label,text]) => <div key={label as string}>{typeof Icon !== "string" && <Icon/>}<span><strong>{label as string}</strong><small>{text as string}</small></span></div>)}</div>
          <a className="nx-c-scroll" href="#ideia"><ArrowDown/><span>Role para descobrir</span></a>
        </section>

        <section id="ideia" className="nx-c-idea">
          <div className="nx-c-shade" />
          <div className="nx-c-shell"><ScrollReveal><p className="nx-c-kicker">Do pensamento à ação</p><h2>Você pensa.<br/>A Nexora ajuda a transformar em <em>ação.</em></h2><p>Você tem uma dúvida. Pergunte. Quer aprender alguma coisa. Aprenda. Tem uma ideia. Desenvolva. Precisa organizar sua vida. Planeje. Existe algo que se repete. Automatize. Não pode esquecer um compromisso. Programe. Tem um objetivo. Crie um caminho. Quer entender melhor seu dinheiro. Organize e acompanhe.</p><p>Uma inteligência que acompanha diferentes momentos da sua vida.</p></ScrollReveal></div>
        </section>

        <section id="plataforma" className="nx-c-platform nx-c-panel">
          <div className="nx-c-shell"><ScrollReveal className="nx-c-platform-grid">
            <div><p className="nx-c-kicker">Uma experiência conectada</p><h2><em>Tudo</em> conectado.</h2><p>Seu assistente não precisa existir separado do resto. Ele pode trabalhar junto com seus objetivos, planos, tarefas, projetos, automações, calendário e organização financeira.</p><p>Uma conversa pode gerar um plano. Um plano pode gerar tarefas. Tarefas podem ser automatizadas. Objetivos podem ser acompanhados. Compromissos podem gerar lembretes.</p><div className="nx-c-cta-row"><Button asChild className="nx-c-primary"><a href="#beneficios">Ver possibilidades<ArrowRight/></a></Button></div></div>
            <div className="nx-c-device-stage"><ProductPreview /><div className="nx-c-phone"><strong>Nexora</strong><span>Seu projeto, sempre com você.</span>{PRODUCT_MODULES.slice(0,6).map(([Icon,label]) => <small key={label}><Icon/>{label}</small>)}</div></div>
          </ScrollReveal><div className="nx-c-mantra"><span>Uma inteligência</span><i/><span>Diferentes áreas</span><i/><span>Uma experiência conectada</span></div></div>
        </section>

        <section id="beneficios" className="nx-c-results nx-c-panel">
          <div className="nx-c-shell"><ScrollReveal className="nx-c-results-top"><div><p className="nx-c-kicker">Possibilidades reais</p><h2>Uma inteligência para diferentes momentos da <em>sua vida.</em></h2><p>Aprender. Organizar. Criar. Automatizar. Planejar. Acompanhar. Lembrar. Entender melhor suas finanças. Cada capacidade existe para transformar uma intenção em um próximo passo.</p><div className="nx-c-cta-row"><PrimaryCta authenticated={authenticated} /><Button asChild variant="ghost"><a href="#como-funciona">Ver como funciona<ArrowRight/></a></Button></div></div><div className="nx-c-results-product"><ProductPreview /></div></ScrollReveal>
          <ScrollReveal className="nx-c-benefits"><div className="nx-c-benefits-intro"><p className="nx-c-kicker">Da intenção ao resultado</p><h3>Você escolhe o que quer realizar.</h3><p>A Nexora oferece clareza, organização e acompanhamento para ajudar você a chegar lá — sem tirar suas escolhas do caminho.</p></div><div className="nx-c-benefit-grid">{BENEFITS.map(([Icon,title,text]) => <article key={title}><span><Icon/></span><h3>{title}</h3><p>{text}</p></article>)}</div></ScrollReveal></div>
        </section>

        <section id="como-funciona" className="nx-c-practice nx-c-panel">
          <div className="nx-c-practice-hero"><div className="nx-c-shade"/><div className="nx-c-shell"><ScrollReveal><p className="nx-c-kicker">Ideias e projetos</p><h2>Uma ideia pode<br/><em>começar aqui.</em></h2><p>Você não precisa ter tudo planejado. Pode começar com: “Eu tive uma ideia.” Um negócio. Um site. Um projeto pessoal. Uma nova criação. Uma meta que você quer alcançar.</p><p>Você traz a intenção. A Nexora ajuda a construir o caminho.</p><PrimaryCta authenticated={authenticated}/></ScrollReveal></div></div>
          <div className="nx-c-shell"><ol className="nx-c-flow">{FLOW.map(([n,title,text],index) => <li key={title}><span>{n}</span><strong>{title}</strong><p>{text}</p>{index < FLOW.length - 1 && <ArrowRight/>}</li>)}</ol>
          <div className="nx-c-duo"><ScrollReveal className="nx-c-assistant"><div><p className="nx-c-kicker">Objetivos</p><h3>Transforme objetivos em próximos passos.</h3><p>Objetivos grandes podem parecer distantes. Por isso, não comece pensando em tudo. Comece pensando no próximo passo.</p><p>Menos “um dia eu faço”. Mais “esse é o próximo passo”.</p></div><div className="nx-c-assistant-ui"><header><MessageSquareText/><strong>Assistente Nexora</strong></header><p className="is-user">Tenho um objetivo, mas não sei por onde começar.</p><p><strong>Vamos organizar o que precisa acontecer e definir o próximo passo.</strong></p><div>Digite sua mensagem… <ArrowRight/></div></div></ScrollReveal>
          <ScrollReveal className="nx-c-experience"><div><p className="nx-c-kicker">Aprendizado</p><h3>Aprenda sem precisar descobrir tudo sozinho.</h3><p>Uma prova. Uma matéria difícil. Uma habilidade nova. Um assunto que despertou sua curiosidade.</p><ul><li><Check/>Pergunte, explore e pratique</li><li><Check/>Revise o que aprendeu</li><li><Check/>Crie planos de estudo</li><li><Check/>Avance no seu ritmo</li></ul><p>Você escolhe o que quer aprender. A Nexora ajuda você a chegar lá.</p></div><div className="nx-c-mini-product"><ProductPreview compact/></div></ScrollReveal></div></div>
        </section>

        <section className="nx-c-closing-hero">
          <div className="nx-c-shade"/><div className="nx-c-shell"><ScrollReveal><p className="nx-c-kicker">Possibilidades</p><h2>E quanto mais você usa,<br/>mais possibilidades <em>aparecem.</em></h2><p>Hoje você pode entrar para estudar. Amanhã para organizar um projeto. Depois para automatizar uma tarefa. Outro dia para acompanhar seus objetivos. Ou simplesmente porque surgiu uma ideia.</p><p>A Nexora não precisa fazer apenas uma coisa. Ela pode acompanhar você em muitas delas.</p><div className="nx-c-cta-row"><PrimaryCta authenticated={authenticated}/></div></ScrollReveal></div>
        </section>

        <section className="nx-c-unify nx-c-panel"><div className="nx-c-shell"><ScrollReveal className="nx-c-unify-grid"><div><p className="nx-c-kicker">Autonomia</p><h2>Sua vida continua sendo sua.</h2><p>Você continua escolhendo. Você continua criando. Você continua decidindo. Você continua no controle.</p><p>A Nexora existe para ampliar o que você consegue fazer.</p><div className="nx-c-module-list">{PRODUCT_MODULES.map(([Icon,label]) => <span key={label}><Icon/>{label}</span>)}</div></div><div className="nx-c-compare"><div><strong>Não é apenas mais uma ferramenta</strong><small>É um lugar para chegar quando você precisa descobrir o próximo passo.</small><span>Não sabe por onde começar</span><span>Quer aprender alguma coisa</span><span>Precisa organizar sua vida</span><span>Teve uma ideia</span></div><ArrowRight/><div className="is-nexora"><Brand/><small>A Nexora está ali para ajudar você a descobrir o próximo passo.</small><span>Precisa terminar algo</span><span>Quer automatizar uma tarefa</span><span>Tem um objetivo</span><span>Precisa lembrar de alguma coisa</span></div></div></ScrollReveal></div></section>

        <section id="faq" className="nx-c-faq nx-c-panel"><div className="nx-c-shell"><ScrollReveal className="nx-c-faq-grid"><div><p className="nx-c-kicker">Perguntas frequentes</p><h2>Tire suas dúvidas sobre a Nexora.</h2><p>Respostas diretas para você entender como começar e trabalhar dentro da plataforma.</p></div><div className="nx-c-faq-list">{FAQ.map(([question,answer]) => <details key={question}><summary>{question}<Plus/></summary><p>{answer}</p></details>)}</div></ScrollReveal>
        <ScrollReveal className="nx-c-contact"><div><p className="nx-c-kicker">Converse com a Nexora</p><h3>O que você quer realizar?</h3></div><LandingLeadForm/></ScrollReveal>
        <ScrollReveal className="nx-c-last"><p className="nx-c-kicker">Nexora</p><h2>O que você quer<br/><em>realizar?</em></h2><PrimaryCta authenticated={authenticated}/><small>Crie sua conta. Entre. Conte o que você precisa. E comece por aí.</small></ScrollReveal></div></section>
      </main>

      <footer className="nx-c-footer"><Brand/><p>Você pensa. A Nexora ajuda a transformar em ação.</p><nav aria-label="Links legais"><Link to="/privacy">Privacidade</Link><Link to="/terms">Termos</Link><Link to="/planos">Planos</Link></nav><small>© {new Date().getFullYear()} Nexora.</small></footer>
      <WhatsAppButton />
    </div>
  );
}
