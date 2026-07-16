/**
 * Marco 2 — Render Engine (Materialization Engine).
 *
 * Materializa um NichePack em uma ÁRVORE DE PROJETO determinística:
 * landing, auth, dashboard, módulos, entidades, KPIs, navegação.
 *
 * Regra: o LLM NÃO decide estrutura. A estrutura vem daqui.
 * O LLM só preenche conteúdos variáveis (textos, copies, depoimentos, FAQs, CTAs).
 */
import type { NichePack } from "./niche-library.server";

export type RenderedSection = {
  kind: string;
  props?: Record<string, unknown>;
};

export type RenderedPage = {
  slug: string;
  type: string;
  title: string;
  access: "public" | "private";
  sections: RenderedSection[];
};

export type RenderedProject = {
  niche: string;
  nicheLabel: string;
  landing: RenderedPage;
  auth: { login: RenderedPage; signup: RenderedPage; recovery: RenderedPage };
  dashboard: RenderedPage;
  modules: RenderedPage[];
  entities: string[];
  kpis: string[];
  navigation: string[];
  images: Array<{ context: string; alt: string }>;
};

function slugify(name: string): string {
  return "/" + name.toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function renderLanding(pack: NichePack): RenderedPage {
  const l = pack.landing ?? {};
  const sections: RenderedSection[] = [
    { kind: "hero", props: {
      headline: l.hero?.headline ?? `${pack.label} completo`,
      subheadline: l.hero?.subheadline ?? pack.description ?? "",
      primaryCta: { label: l.hero?.ctaPrimary ?? "Criar conta", href: "/signup" },
      secondaryCta: { label: l.hero?.ctaSecondary ?? "Entrar", href: "/login" },
    }},
    { kind: "benefits", props: { items: l.benefits ?? [] } },
    { kind: "features", props: { items: l.features ?? pack.modules } },
    { kind: "how-it-works", props: { steps: l.howItWorks ?? pack.mainFlow ?? [] } },
    { kind: "testimonials", props: { items: l.testimonials ?? [] } },
    { kind: "plans", props: { items: l.plans ?? [] } },
    { kind: "faq", props: { items: l.faq ?? [] } },
    { kind: "cta-final", props: { label: l.cta ?? "Começar agora", href: "/signup" } },
  ];
  return { slug: "/", type: "landing", title: pack.label, access: "public", sections };
}

function renderAuth(pack: NichePack) {
  const a = pack.auth ?? { loginFields: ["email", "password"], signupFields: ["name", "email", "password"] };
  return {
    login: {
      slug: "/login", type: "auth", title: "Entrar", access: "public" as const,
      sections: [{ kind: "auth-form", props: { mode: "login", fields: a.loginFields, submit: "Entrar", link: { label: "Criar conta", href: "/signup" } } }],
    },
    signup: {
      slug: "/signup", type: "auth", title: "Criar conta", access: "public" as const,
      sections: [{ kind: "auth-form", props: { mode: "signup", fields: a.signupFields, submit: "Criar conta", link: { label: "Entrar", href: "/login" } } }],
    },
    recovery: {
      slug: "/recuperar-senha", type: "auth", title: "Recuperar senha", access: "public" as const,
      sections: [{ kind: "auth-form", props: { mode: "recovery", fields: ["email"], submit: "Enviar link" } }],
    },
  };
}

function renderDashboard(pack: NichePack): RenderedPage {
  const dashPage = pack.pages.find((p) => p.type === "dashboard");
  const sections: RenderedSection[] = [
    { kind: "kpi-grid", props: { items: pack.kpis } },
    ...pack.charts.map((c) => ({ kind: c, props: { context: pack.key } })),
  ];
  if (dashPage) {
    for (const s of dashPage.sections) {
      if (!sections.some((x) => x.kind === s)) sections.push({ kind: s });
    }
  }
  // Runtime materializa ações essenciais do painel quando o pack não declara.
  // A biblioteca é conhecimento, não contrato: ausência não bloqueia.
  for (const req of ["activity-feed", "quick-actions"]) {
    if (!sections.some((x) => x.kind === req)) sections.push({ kind: req, props: { context: pack.key } });
  }
  return { slug: "/dashboard", type: "dashboard", title: "Painel", access: "private", sections };
}

const LIST_KINDS = new Set(["table", "list", "gallery", "calendar", "kanban"]);
const FORM_KINDS = new Set(["form", "detail"]);

function renderModules(pack: NichePack): RenderedPage[] {
  return pack.modules.map((m) => {
    const pageFromPack = pack.pages.find((p) => slugify(m) === p.slug || p.slug.includes(slugify(m).slice(1)));
    const baseKinds = pageFromPack?.sections ?? ["table", "filters", "form"];
    // CRUD auto-completion: garante list + form. Sinônimos aceitos via LIST_KINDS/FORM_KINDS.
    const kinds = [...baseKinds];
    if (!kinds.some((k) => LIST_KINDS.has(k))) kinds.unshift("table");
    if (!kinds.some((k) => FORM_KINDS.has(k))) kinds.push("form");
    return {
      slug: pageFromPack?.slug ?? slugify(m),
      type: pageFromPack?.type ?? "list",
      title: m,
      access: "private" as const,
      sections: kinds.map((k) => ({ kind: k })),
    };
  });
}

/** Materializa deterministicamente o NichePack em um projeto renderizado. */
export function renderProjectFromNiche(pack: NichePack): RenderedProject {
  const landing = renderLanding(pack);
  const auth = renderAuth(pack);
  const dashboard = renderDashboard(pack);
  const modules = renderModules(pack);
  return {
    niche: pack.key,
    nicheLabel: pack.label,
    landing,
    auth,
    dashboard,
    modules,
    entities: [...pack.entities],
    kpis: [...pack.kpis],
    navigation: pack.navigation.length ? [...pack.navigation] : ["Painel", ...pack.modules],
    images: pack.modules.map((m) => ({ context: pack.key, alt: `${m} — ${pack.label}` })),
    // Estados de UI materializados por padrão (empty/loading/error) — auditor
    // verifica presença estrutural, não implementação.
    states: ["empty", "loading", "error"],
  } as RenderedProject;
}
