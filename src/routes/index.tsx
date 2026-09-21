import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { GlobalSettingsButton } from "@/components/global-settings-button";
import { LandingLeadForm } from "@/components/landing-lead-form";
import { ProductPreview } from "@/components/landing/product-preview";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { WhatsAppButton } from "@/components/whatsapp-button";
import nexoraLogo from "@/assets/nexora-logo.png.asset.json";
import {
  ArrowDown, ArrowRight, BarChart3, Blocks, BookOpen, BriefcaseBusiness,
  Check, ChevronRight, CircleUserRound, Clock3, Code2, FileText, FolderKanban,
  Globe2, History, KeyRound, Layers3, LayoutDashboard, LockKeyhole, Menu,
  MessageSquareText, MousePointer2, Palette, Plus, Rocket, Search, ShieldCheck,
  Sparkles, UsersRound, WalletCards, Workflow, X,
} from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    title: "Nexora — Transforme suas ideias em projetos reais",
    meta: [
      { name: "description", content: "Crie, organize, desenvolva e publique projetos, sites e experiências digitais em um único espaço com a Nexora." },
      { property: "og:title", content: "Nexora — Crie. Organize. Execute. Evolua." },
      { property: "og:description", content: "Uma plataforma completa para transformar ideias em projetos reais, do planejamento à publicação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Nexora — Transforme suas ideias em projetos reais" },
      { name: "twitter:description", content: "Criação, organização e execução em um só lugar." },
    ],
  }),
});

const CAPABILITIES = [
  { icon: Globe2, label: "Sites profissionais", text: "Do briefing à publicação, com edição contínua e domínio próprio nos planos disponíveis." },
  { icon: FileText, label: "Páginas de vendas", text: "Estruture ofertas, conteúdos e chamadas para ação em páginas prontas para evoluir." },
  { icon: Palette, label: "Criativos", text: "Organize materiais visuais e conteúdos na biblioteca do seu workspace." },
  { icon: FolderKanban, label: "Projetos", text: "Mantenha entregas, versões, recursos e pessoas dentro do mesmo contexto." },
];

const BENEFITS = [
  [Clock3, "Mais tempo no trabalho que importa", "O fluxo concentra planejamento, criação, edição e publicação, reduzindo trocas desnecessárias de contexto."],
  [Layers3, "Tudo permanece conectado", "Projetos, páginas, recursos e histórico ficam organizados dentro do mesmo ambiente."],
  [Rocket, "Da intenção à entrega", "Você começa explicando o que precisa e avança sobre uma estrutura que já pode ser editada e publicada."],
  [History, "Projetos que continuam evoluindo", "Depois de publicar, você pode ajustar o conteúdo e acompanhar novas versões sem recomeçar do zero."],
];

const AUDIENCES = [
  [BriefcaseBusiness, "Empreendedores", "Para tirar uma ideia do papel e construir uma presença profissional."],
  [MousePointer2, "Criadores", "Para transformar conceitos e conteúdo em experiências digitais organizadas."],
  [CircleUserRound, "Profissionais", "Para executar projetos próprios ou de clientes com um fluxo mais claro."],
  [UsersRound, "Equipes e agências", "Para dividir responsabilidades com papéis, permissões e histórico de atividades."],
];

const FLOW = ["Ideia", "Planejamento", "Criação", "Edição", "Publicação", "Evolução"];

const FAQ = [
  ["O que é a Nexora?", "A Nexora é uma plataforma para criar, organizar e desenvolver projetos digitais em um só lugar. Ela reúne planejamento, construção, edição, publicação e acompanhamento em uma experiência integrada."],
  ["Como começo?", "Crie sua conta, escolha o que deseja construir e descreva sua necessidade. A Nexora orienta os próximos passos dentro do produto."],
  ["O que posso criar?", "A plataforma oferece fluxos para sites profissionais, páginas, aplicações, projetos, conteúdos e materiais organizados na biblioteca."],
  ["Preciso saber programar?", "Não. A experiência foi desenhada para transformar instruções claras em estruturas editáveis, sem exigir conhecimento técnico para começar."],
  ["Existem planos diferentes?", "Sim. Há plano gratuito e opções Pro e Pro+ com capacidades, créditos e recursos diferentes. As condições atuais aparecem dentro da área de Planos."],
  ["Como meus projetos são protegidos?", "A Nexora usa autenticação, regras de acesso, isolamento por usuário e workspace, papéis de equipe e registros de atividade para proteger o acesso aos dados."],
  ["Posso continuar editando depois de publicar?", "Sim. O projeto continua disponível para ajustes e novas versões, sem exigir que você recomece a construção."],
  ["A Nexora funciona para equipes?", "Sim. Workspaces permitem convidar colaboradores e organizar acessos com papéis e permissões."],
];

function ProductIcon({ icon: Icon, label }: { icon: typeof Globe2; label: string }) {
  return <div className="nx-ecosystem-node"><span><Icon aria-hidden="true" /></span><strong>{label}</strong></div>;
}

function Landing() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="nx-landing min-h-screen bg-background text-foreground">
      <header className="nx-site-header">
        <div className="nx-nav-wrap">
          <a href="#inicio" className="nx-brand" aria-label="Nexora — início"><img src={nexoraLogo.url} alt="" /><span>Nexora</span></a>
          <nav className="nx-desktop-nav" aria-label="Navegação principal">
            <a href="#plataforma">Plataforma</a><a href="#possibilidades">Possibilidades</a><a href="#como-funciona">Como funciona</a><a href="#seguranca">Segurança</a><a href="#faq">Dúvidas</a>
          </nav>
          <div className="nx-nav-actions"><GlobalSettingsButton align="right" /><Button asChild variant="ghost" size="sm"><Link to="/auth">Entrar</Link></Button><Button asChild size="sm"><Link to="/auth">Começar grátis</Link></Button></div>
          <Button variant="ghost" size="icon" className="nx-menu-button" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"} onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? <X /> : <Menu />}</Button>
        </div>
        {menuOpen && <nav className="nx-mobile-nav" aria-label="Navegação móvel">{[["Plataforma","#plataforma"],["Possibilidades","#possibilidades"],["Como funciona","#como-funciona"],["Segurança","#seguranca"],["Dúvidas","#faq"]].map(([label, href]) => <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}<ChevronRight /></a>)}<Button asChild><Link to="/auth">Começar gratuitamente</Link></Button></nav>}
      </header>

      <main>
        <section id="inicio" className="nx-hero">
          <div className="nx-hero-copy">
            <p className="nx-eyebrow">Plataforma para transformar intenção em execução</p>
            <h1>Transforme suas ideias em projetos reais.</h1>
            <p className="nx-hero-sub">Crie, organize e desenvolva seus projetos em um único espaço, com ferramentas inteligentes trabalhando junto com você.</p>
            <div className="nx-cta-row"><Button asChild size="lg"><Link to="/auth">Começar gratuitamente <ArrowRight /></Link></Button><Button asChild size="lg" variant="outline"><a href="#plataforma">Conhecer a Nexora <ArrowDown /></a></Button></div>
            <p className="nx-quiet-note"><Check /> Comece pelo plano gratuito e evolua quando precisar.</p>
          </div>
          <div className="nx-hero-product"><ProductPreview /><div className="nx-floating-status"><span><Check /></span><div><small>Projeto publicado</small><strong>Pronto para continuar evoluindo</strong></div></div></div>
          <a href="#transicao" className="nx-scroll-cue" aria-label="Continuar"><span>Explore a plataforma</span><ArrowDown /></a>
        </section>

        <section id="transicao" className="nx-transition-statement">
          <ScrollReveal><p>Uma ideia é apenas o começo.</p><h2>A Nexora ajuda você a transformar essa ideia em algo real.</h2></ScrollReveal>
        </section>

        <section id="plataforma" className="nx-section nx-section-light">
          <ScrollReveal className="nx-split-intro">
            <div><p className="nx-index">01 — A plataforma</p><h2>Seu processo inteiro, dentro do mesmo contexto.</h2><p>A Nexora reúne ferramentas e fluxos para que você transforme ideias em projetos, páginas, sites, conteúdos e outras entregas sem espalhar o trabalho por diferentes ambientes.</p><p>Você planeja, constrói, organiza e evolui a partir de um só lugar.</p></div>
            <ProductPreview compact />
          </ScrollReveal>
        </section>

        <section className="nx-section nx-ecosystem-section">
          <ScrollReveal>
            <div className="nx-section-heading"><p className="nx-index">02 — Ecossistema</p><h2>Menos ferramentas espalhadas.<br />Mais trabalho acontecendo.</h2></div>
            <div className="nx-ecosystem">
              <div className="nx-ecosystem-left"><ProductIcon icon={FolderKanban} label="Projetos" /><ProductIcon icon={Globe2} label="Sites e páginas" /><ProductIcon icon={Palette} label="Criativos" /></div>
              <div className="nx-ecosystem-core"><img src={nexoraLogo.url} alt="" /><strong>Nexora</strong><span>Um espaço de trabalho integrado</span></div>
              <div className="nx-ecosystem-right"><ProductIcon icon={MessageSquareText} label="Assistente" /><ProductIcon icon={Blocks} label="Ferramentas" /><ProductIcon icon={WalletCards} label="Financeiro" /></div>
            </div>
          </ScrollReveal>
        </section>

        <section id="possibilidades" className="nx-section nx-section-light nx-capabilities-section">
          <ScrollReveal>
            <div className="nx-section-heading nx-heading-row"><div><p className="nx-index">03 — Possibilidades reais</p><h2>O que você pode criar.</h2></div><p>Da primeira estrutura à entrega publicada, cada capacidade vive dentro do mesmo fluxo de projeto.</p></div>
            <div className="nx-capability-showcase">
              {CAPABILITIES.map(({ icon: Icon, label, text }, index) => <article key={label} className="nx-capability-item"><div className="nx-capability-number">0{index + 1}</div><div className="nx-capability-visual"><Icon /><span className="nx-capability-window"><i /><i /><i /></span></div><div><h3>{label}</h3><p>{text}</p></div></article>)}
            </div>
          </ScrollReveal>
        </section>

        <section className="nx-section nx-benefits-section">
          <ScrollReveal>
            <div className="nx-section-heading"><p className="nx-index">04 — O que muda no seu trabalho</p><h2>Feita para facilitar o caminho entre pensar e entregar.</h2></div>
            <div className="nx-benefits-list">{BENEFITS.map(([Icon, title, text], index) => <article key={title as string}><span className="nx-benefit-index">{index + 1}</span><Icon /><div><h3>{title as string}</h3><p>{text as string}</p></div></article>)}</div>
          </ScrollReveal>
        </section>

        <section className="nx-section nx-result-section">
          <ScrollReveal>
            <div className="nx-section-heading"><p className="nx-index">05 — Do pedido ao resultado</p><h2>Você diz o que precisa.<br />A Nexora ajuda a transformar em resultado.</h2></div>
            <div className="nx-result-flow">
              <div className="nx-prompt-box"><small>Seu pedido</small><p>“Crie um site profissional para apresentar meus serviços e facilitar o contato dos clientes.”</p><span><ArrowRight /> Enviar para o projeto</span></div>
              <div className="nx-process-line"><i /><span>Estrutura · Conteúdo · Design · Revisão</span></div>
              <div className="nx-result-window"><div className="nx-window-bar"><i/><i/><i/><span>Projeto / Página inicial</span></div><div className="nx-result-page"><small>Seu negócio, apresentado com clareza</small><strong>Uma presença profissional começa por uma experiência bem construída.</strong><p>Conteúdo organizado, serviços em destaque e um caminho claro para o contato.</p><b>Solicitar atendimento</b></div></div>
            </div>
          </ScrollReveal>
        </section>

        <section className="nx-section nx-section-light nx-audience-section">
          <ScrollReveal>
            <div className="nx-section-heading nx-heading-row"><div><p className="nx-index">06 — Para quem faz</p><h2>Um ambiente flexível para diferentes formas de trabalhar.</h2></div><p>Você não precisa adaptar sua ideia a uma ferramenta isolada. A Nexora acompanha o contexto do seu projeto.</p></div>
            <div className="nx-audience-grid">{AUDIENCES.map(([Icon, title, text]) => <article key={title as string}><Icon/><h3>{title as string}</h3><p>{text as string}</p></article>)}</div>
          </ScrollReveal>
        </section>

        <section id="como-funciona" className="nx-section nx-workflow-section">
          <ScrollReveal>
            <div className="nx-section-heading"><p className="nx-index">07 — Um processo contínuo</p><h2>Da ideia à evolução.</h2><p>A Nexora não termina quando algo fica pronto. Ela mantém o projeto organizado para o próximo passo.</p></div>
            <ol className="nx-workflow">{FLOW.map((step, index) => <li key={step}><span>{String(index + 1).padStart(2,"0")}</span><strong>{step}</strong>{index < FLOW.length - 1 && <ArrowRight />}</li>)}</ol>
          </ScrollReveal>
        </section>

        <section className="nx-section nx-section-light nx-assistant-section">
          <ScrollReveal className="nx-assistant-layout">
            <div><p className="nx-index">08 — Assistente Nexora</p><h2>Apoio que trabalha dentro do seu contexto.</h2><p>O Assistente ajuda a entender, planejar, organizar e solucionar dúvidas. Ele complementa seus projetos sem transformar a experiência em uma conversa isolada.</p><ul><li><Check/>Organize os próximos passos de um projeto</li><li><Check/>Tire dúvidas e pesquise assuntos</li><li><Check/>Estruture conteúdos e decisões</li><li><Check/>Trabalhe com os recursos da plataforma</li></ul></div>
            <div className="nx-assistant-ui"><div className="nx-assistant-head"><span>N</span><div><strong>Assistente Nexora</strong><small>Dentro do Workspace principal</small></div></div><div className="nx-user-message">Organize os próximos passos para publicar este projeto.</div><div className="nx-assistant-message"><strong>Vamos concluir em três etapas:</strong><ol><li>Revisar o conteúdo e os links</li><li>Validar a versão para celular</li><li>Publicar e acompanhar o projeto</li></ol></div><div className="nx-assistant-input">Pergunte ou peça ajuda… <ArrowRight /></div></div>
          </ScrollReveal>
        </section>

        <section className="nx-section nx-premium-section">
          <ScrollReveal>
            <div className="nx-section-heading nx-heading-row"><div><p className="nx-index">09 — Experiência integrada</p><h2>Tudo foi pensado para você trabalhar melhor.</h2></div><p>Navegação clara, projetos acessíveis e ferramentas que preservam o contexto do que você está fazendo.</p></div>
            <div className="nx-premium-frame"><ProductPreview /><div className="nx-experience-notes"><span><LayoutDashboard/>Navegação organizada</span><span><Workflow/>Fluxos conectados</span><span><BarChart3/>Visão do progresso</span><span><UsersRound/>Trabalho em equipe</span></div></div>
          </ScrollReveal>
        </section>

        <section id="seguranca" className="nx-section nx-section-light nx-security-section">
          <ScrollReveal>
            <div className="nx-section-heading"><p className="nx-index">10 — Segurança e confiança</p><h2>Projetos organizados.<br />Acessos sob controle.</h2><p>A proteção acontece na estrutura do produto, sem depender apenas do que aparece na tela.</p></div>
            <div className="nx-security-grid"><article><LockKeyhole/><h3>Autenticação</h3><p>O acesso à plataforma é protegido por uma conta autenticada.</p></article><article><KeyRound/><h3>Papéis e permissões</h3><p>Workspaces controlam o que cada membro pode visualizar e executar.</p></article><article><ShieldCheck/><h3>Isolamento de dados</h3><p>Regras de acesso separam projetos e informações por usuário e workspace.</p></article><article><History/><h3>Atividade registrada</h3><p>Histórico e auditoria ajudam a acompanhar mudanças importantes.</p></article></div>
          </ScrollReveal>
        </section>

        <section className="nx-section nx-consolidation-section">
          <ScrollReveal>
            <div className="nx-section-heading"><p className="nx-index">11 — Simplicidade operacional</p><h2>Troque a fragmentação por um ecossistema.</h2></div>
            <div className="nx-consolidation"><div className="nx-fragmented"><span>Várias ferramentas</span><span>Várias abas</span><span>Vários processos</span><span>Vários logins</span></div><ArrowRight className="nx-consolidation-arrow"/><div className="nx-unified"><img src={nexoraLogo.url} alt=""/><strong>Nexora</strong><p>Um ambiente para criar, organizar, executar e evoluir.</p></div></div>
          </ScrollReveal>
        </section>

        <section className="nx-conversion-pause">
          <ScrollReveal><img src={nexoraLogo.url} alt=""/><p>Nexora</p><h2>Agora transforme sua próxima ideia em realidade.</h2><Button asChild size="lg"><Link to="/auth">Começar gratuitamente <ArrowRight/></Link></Button></ScrollReveal>
        </section>

        <section id="faq" className="nx-section nx-section-light nx-faq-section">
          <ScrollReveal>
            <div className="nx-faq-layout"><div className="nx-section-heading"><p className="nx-index">12 — Perguntas frequentes</p><h2>O essencial antes de começar.</h2><p>Se quiser conversar sobre um caso específico, fale com a equipe logo abaixo.</p></div><div className="nx-faq-list">{FAQ.map(([q,a]) => <details key={q}><summary>{q}<Plus/></summary><p>{a}</p></details>)}</div></div>
            <div className="nx-lead-area"><div><p className="nx-index">Converse com a Nexora</p><h3>Tem um projeto específico em mente?</h3><p>Conte o que deseja colocar em prática.</p></div><LandingLeadForm /></div>
          </ScrollReveal>
        </section>

        <section className="nx-final-cta">
          <ScrollReveal><p className="nx-index">Crie. Organize. Execute. Evolua.</p><h2>Sua próxima ideia pode começar agora.</h2><p>Entre na Nexora e transforme suas ideias em projetos reais.</p><Button asChild size="lg"><Link to="/auth">Começar gratuitamente <ArrowRight/></Link></Button><small>Sem complicação. Entre, escolha o que deseja criar e comece.</small></ScrollReveal>
        </section>
      </main>

      <footer className="nx-footer"><div><a href="#inicio" className="nx-brand"><img src={nexoraLogo.url} alt=""/><span>Nexora</span></a><p>Uma plataforma para transformar ideias em projetos reais.</p></div><nav aria-label="Links legais"><Link to="/privacy">Privacidade</Link><Link to="/terms">Termos de uso</Link><Link to="/auth">Entrar</Link></nav><small>© {new Date().getFullYear()} Nexora. Todos os direitos reservados.</small></footer>
      <WhatsAppButton />
    </div>
  );
}