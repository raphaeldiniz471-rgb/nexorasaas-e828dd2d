/**
 * NEXORA — APPLICATION UI ENGINE (Fase 9).
 * Deriva telas/navegação do Application Specification. Sem templates SaaS,
 * sem landing de marketing, sem pricing/planos/tenant selector.
 */
import type { ApplicationSpecification } from "./application-spec.server";
import { pickCachedBankImages } from "./media-bank.server";
import { applyComponentBlueprint, buildMobileNav } from "./application-component-blueprint.server";

export type ApplicationScreen = {
  route: string;
  kind: "dashboard" | "list" | "form" | "detail" | "profile" | "report" | "calendar" | "landing";
  entity?: string;
  states: ("loading" | "empty" | "error" | "ready")[];
  components: string[];
  title?: string;
  role?: string;
  roleSlug?: string;
  sections?: Array<Record<string, unknown>>;
  meta?: Record<string, unknown>;
};

export type ApplicationUiManifest = {
  screens: ApplicationScreen[];
  navigation: { label: string; route: string; href?: string; role?: string }[];
  mobileNav?: { label: string; route: string; href?: string; role?: string }[];
  responsive: "mobile-first";
  forbidden: string[];
};

/** Todo item de navegação nasce com destino real (`href` = rota da tela). */
function withHref<T extends { route: string; href?: string }>(items: T[]): T[] {
  return items.map((item) => ({ ...item, href: item.href || item.route }));
}

/** Aplica o blueprint oficial de componentes/shell sobre o manifesto. */
function withBlueprint(manifest: ApplicationUiManifest): ApplicationUiManifest {
  return {
    ...manifest,
    screens: applyComponentBlueprint(manifest.screens),
    navigation: withHref(manifest.navigation),
    mobileNav: withHref(buildMobileNav(manifest.navigation)),
  };
}


const FORBIDDEN = ["pricing", "plans", "marketing-landing", "tenant-selector", "crm-dashboard"];

/** Página de apresentação pública (site-like) derivada do prompt/spec. */
function landingScreen(spec: ApplicationSpecification, states: ApplicationScreen["states"]): ApplicationScreen {
  const cta = [
    { type: "link", label: "Entrar", href: "/login", variant: "outline" },
    { type: "link", label: "Criar conta", href: "/signup", variant: "primary" },
  ];
  const hasBooking = spec.entities.some((e) => e.name === "appointments");
  const entityLabels = spec.entities
    .filter((e) => !["business_hours", "time_blocks"].includes(e.name))
    .map((e) => labelFor(e.name));

  const steps = hasBooking
    ? [
        { title: "Escolha o serviço", description: "Veja o catálogo real cadastrado no aplicativo." },
        { title: "Selecione profissional e horário", description: "Só aparecem horários livres, sem conflito de agenda." },
        { title: "Confirme o agendamento", description: "Você acompanha, reagenda ou cancela pela sua conta." },
      ]
    : [
        { title: "Crie sua conta", description: "Acesso seguro e dados isolados por usuário." },
        { title: "Cadastre suas informações", description: `Comece por ${entityLabels.slice(0, 2).join(" e ") || "seus registros"}.` },
        { title: "Opere no dia a dia", description: "Tudo em um painel único, com histórico completo." },
      ];

  const benefits = entityLabels.slice(0, 6).map((label) => ({
    title: label,
    description: `Gestão completa de ${label.toLowerCase()} dentro do aplicativo.`,
  }));

  // Conexão com o motor de sites: mesmo banco de mídia curado por nicho.
  const bank = pickCachedBankImages({
    prompt: `${spec.appName} ${spec.description} ${spec.modules.join(" ")}`,
    seed: spec.appName,
    limit: 3,
  });
  const img = (i: number) => bank.images[i]?.url ?? undefined;

  return {
    route: "/", kind: "landing", states,
    components: ["hero", "benefits", "how-it-works", "features", "cta-final", "footer"],
    title: spec.appName, role: "*", roleSlug: "public",
    meta: { type: "landing", role: "*", roleSlug: "public", origin: "application_ui_engine", why: "Apresentação pública do aplicativo com acesso à conta." },
    sections: [
      { kind: "hero", title: spec.appName, data: null, props: { subtitle: spec.description, actions: cta, align: "left", media: "right", image: img(0) } },
      { kind: "benefits", title: "Tudo o que o aplicativo controla", data: null, props: { items: benefits } },
      { kind: "how-it-works", title: hasBooking ? "Como agendar" : "Como funciona", data: null, props: { steps, items: steps } },
      { kind: "features", title: "Recursos incluídos", data: null, props: { items: spec.features.slice(0, 8).map((f) => ({ title: f })), image: img(1) } },
      { kind: "cta-final", title: "Comece agora", data: null, props: { subtitle: "Crie sua conta e use o aplicativo com os seus próprios dados.", actions: cta } },
      { kind: "footer", title: spec.appName, data: null, props: {} },
    ],
  };
}




/**
 * Página de apresentação só existe quando o usuário PEDIU (contexto oficial de
 * aplicativos: app abre direto na tela funcional, nunca em landing/boas-vindas).
 */
export function wantsPresentationPage(spec: ApplicationSpecification, prompt?: string): boolean {
  const text = `${prompt ?? ""} ${spec.description} ${spec.features.join(" ")}`.toLowerCase();
  return /(landing|p[áa]gina de apresenta|p[áa]gina inicial p[úu]blica|site institucional|p[áa]gina de vendas|home p[úu]blica|vitrine)/.test(text);
}

export function buildApplicationUi(spec: ApplicationSpecification, opts?: { prompt?: string }): ApplicationUiManifest {
  const states: ApplicationScreen["states"] = ["loading", "empty", "error", "ready"];
  const withLanding = wantsPresentationPage(spec, opts?.prompt);
  const hasBooking = spec.entities.some((e) => e.name === "appointments");

  const origin = (role: string, entity?: string) => ({
    role,
    roleSlug: role,
    origin: "business_runtime",
    why: entity ? `Operação de ${entity} autorizada para ${role}.` : `Experiência principal do perfil ${role}.`,
    evidence: ["application_spec", `role:${role}`, ...(entity ? [`entity:${entity}`] : [])],
    trace: { origin: "application_ui_engine", role, entity: entity ?? null },
  });

  const screens: ApplicationScreen[] = [
    ...(withLanding ? [landingScreen(spec, states)] : []),
    { route: withLanding ? "/dashboard" : "/", kind: "dashboard", states, components: ["stat-cards", "recent-list"], title: "Início", meta: origin("app") },

    { route: "/login", kind: "form", states, components: ["auth-form"], title: "Entrar" },
    { route: "/signup", kind: "form", states, components: ["auth-form"], title: "Criar Conta" },
    { route: "/recover-password", kind: "form", states, components: ["auth-form"], title: "Recuperar Senha" },
  ];

  if (hasBooking) {
    screens.push({
      route: "/agenda",
      kind: "calendar",
      entity: "appointments",
      states,
      components: ["calendar", "day-view", "slot-picker", "conflict-check"],
      title: "Agenda",
      meta: origin("app", "appointments"),
    });
  }


  for (const e of spec.entities) {
    const isConfig = e.name === "settings" || e.name === "configuracoes" || e.name === "config";
    if (isConfig) {
      screens.push({ 
        route: `/${e.name}`, 
        kind: "form", 
        entity: e.name, 
        states, 
        components: ["settings-form", "validation"], 
        title: "Configurações" 
      });
    } else {
      screens.push({ 
        route: `/${e.name}`, 
        kind: "list", 
        entity: e.name, 
        states, 
        components: ["table", "filters", "empty-state"], 
        title: labelFor(e.name)
      });
      screens.push({ 
        route: `/${e.name}/new`, 
        kind: "form", 
        entity: e.name, 
        states, 
        components: ["form", "validation"], 
        title: `Novo ${labelFor(e.name)}`
      });
      screens.push({ 
        route: `/${e.name}/$id`, 
        kind: "detail", 
        entity: e.name, 
        states, 
        components: ["detail", "edit-form", "delete-dialog"], 
        title: `Detalhes ${labelFor(e.name)}`
      });
    }
  }
  screens.push({ route: "/perfil", kind: "profile", states, components: ["profile-form"], title: "Perfil" });
  if (spec.analytics) screens.push({ route: "/relatorios", kind: "report", states, components: ["charts"], title: "Relatórios" });


  // PROTEÇÃO DE ORIGEM: toda tela precisa de meta.origin/why/evidence/trace,
  // senão o renderer bloqueia com RENDER_PAGE_WITHOUT_ORIGIN.
  const withOrigin = screens.map((screen) => {
    const base = origin("app", screen.entity);
    const meta = (screen.meta ?? {}) as Record<string, unknown>;
    return {
      ...screen,
      meta: {
        ...base,
        ...meta,
        origin: (meta["origin"] as string) ?? base.origin,
        why: (meta["why"] as string) ?? `Tela "${screen.title ?? screen.route}" derivada do contrato do aplicativo.`,
        evidence: (meta["evidence"] as string[]) ?? [...base.evidence, `route:${screen.route}`, `kind:${screen.kind}`],
        trace: (meta["trace"] as Record<string, unknown>) ?? { ...base.trace, route: screen.route, kind: screen.kind },
      },
    };
  });

  return withBlueprint({
    screens: withOrigin,

    navigation: [
      { label: "Início", route: withLanding ? "/dashboard" : "/" },
      ...(hasBooking ? [{ label: "Agenda", route: "/agenda" }] : []),
      ...spec.entities.map((e) => ({ label: labelFor(e.name), route: `/${e.name}` })),

      { label: "Perfil", route: "/perfil" },
    ],
    responsive: "mobile-first",
    forbidden: FORBIDDEN,
  });
}

function labelFor(name: string): string {
  const labels: Record<string, string> = {
    clients: "Clientes", services: "Serviços", professionals: "Profissionais",
    appointments: "Agendamentos", business_hours: "Horários", time_blocks: "Bloqueios",
    products: "Produtos", orders: "Pedidos", customers: "Clientes", cash_entries: "Caixa",
    loyalty_points: "Fidelidade", commissions: "Comissões", reviews: "Avaliações",
    packages: "Pacotes", coupons: "Cupons", waitlist: "Lista de espera",
  };
  return labels[name] ?? name.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
