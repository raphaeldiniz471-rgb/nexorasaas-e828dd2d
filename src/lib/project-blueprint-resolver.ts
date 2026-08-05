/**
 * Nexora — Blueprint Resolver (Regra 22).
 * Transforma a intenção do usuário em uma ARQUITETURA COMPLETA antes da geração.
 *
 * Fluxo obrigatório:
 *   Usuário → Classificador (tipo) → Blueprint Resolver → Gerador → Auditor
 *
 * Nenhum projeto pode ser gerado direto do prompt: o gerador precisa da planta.
 */
import { classifyProjectIntent } from "./project-intent-classifier";
import { detectNiche, type NicheBlueprint } from "./saas-niche-blueprints";


export type ProjectCategory = "saas" | "marketplace" | "app" | "internal" | "web";

export type SaaSLayer = "marketing" | "auth" | "product";

export type ProjectBlueprint = {
  tipo: "SaaS" | "Marketplace" | "Aplicativo" | "Sistema Interno" | "Website";
  categoria: ProjectCategory;
  nicho: string | null;
  publico: string;
  objetivo: string;
  camadas: string[];              // ex: ["Landing", "Auth", "App"]
  layers: SaaSLayer[];            // R24: contrato de composição SaaS
  paginas: string[];              // rotas obrigatórias
  modulos: string[];              // áreas internas
  entidades: string[];            // tabelas do banco
  relacionamentos: string[];      // FKs principais
  componentesVisuais: string[];   // dashboard, tabela, agenda...
  fluxos: string[];               // jornadas principais
};


/** Blueprints por categoria (SaaS/Marketplace/App/Sistema). */
const CATEGORY_BLUEPRINTS: Record<ProjectCategory, Partial<ProjectBlueprint>> = {
  saas: {
    tipo: "SaaS",
    camadas: ["Landing", "Auth", "App"],
    paginas: ["Home", "Planos", "Criar conta", "Login", "Dashboard", "Perfil", "Configurações"],
    modulos: ["Dashboard operacional", "Perfil", "Configurações"],
    entidades: ["users", "organizations", "subscriptions", "plans"],
    componentesVisuais: ["landing-hero", "pricing-table", "auth-forms", "app-shell", "dashboard-kpis"],
    fluxos: ["Cadastro → onboarding → dashboard", "Login → app", "Assinar plano"],
  },
  marketplace: {
    tipo: "Marketplace",
    camadas: ["Landing", "Auth", "App comprador", "App vendedor"],
    paginas: ["Home", "Busca", "Produto", "Carrinho", "Checkout", "Pedidos", "Login", "Cadastro", "Painel vendedor"],
    modulos: ["Catálogo", "Busca", "Carrinho", "Pedidos", "Usuários", "Vendedores", "Pagamentos"],
    entidades: ["users", "sellers", "products", "categories", "cart_items", "orders", "payments"],
    componentesVisuais: ["catalog-grid", "search-bar", "product-detail", "cart", "seller-dashboard"],
    fluxos: ["Buscar → comprar → pagar", "Vendedor cadastra produto → recebe pedido"],
  },
  app: {
    tipo: "Aplicativo",
    camadas: ["Onboarding", "Auth", "App mobile-first"],
    paginas: ["Onboarding", "Login", "Cadastro", "Tela principal", "Perfil", "Configurações"],
    modulos: ["Onboarding", "Navegação mobile", "Perfil", "Configurações"],
    entidades: ["users", "sessions", "preferences"],
    componentesVisuais: ["mobile-shell", "bottom-nav", "onboarding-slides"],
    fluxos: ["Onboarding → cadastro → app"],
  },
  internal: {
    tipo: "Sistema Interno",
    camadas: ["Auth", "App"],
    paginas: ["Login", "Dashboard", "Usuários", "Permissões", "Relatórios", "Configurações"],
    modulos: ["Usuários", "Permissões", "Relatórios", "Configurações"],
    entidades: ["users", "roles", "permissions", "audit_logs"],
    componentesVisuais: ["admin-shell", "data-table", "reports"],
    fluxos: ["Admin login → gerenciar dados"],
  },
  web: {
    tipo: "Website",
    camadas: ["Landing"],
    paginas: ["Home", "Sobre", "Serviços", "Contato"],
    modulos: ["Hero", "Sobre", "Serviços", "Benefícios", "Depoimentos", "Contato", "CTA"],
    entidades: [],
    componentesVisuais: ["landing-hero", "about-section", "services-grid", "benefits", "testimonials", "contact-form", "cta-section"],
    fluxos: ["Visitante → conhecer empresa → contato/CTA"],
  },
};


/** Detecção da categoria — delega ao classificador ÚNICO. */
export function detectCategory(prompt: string): ProjectCategory {
  const intent = classifyProjectIntent(prompt);
  if (!intent) return "web";
  // Blueprint resolver unificado: todos os tipos transacionais ou complexos seguem o chassi SaaS
  if (intent === "ecommerce" || intent === "app" || intent === "internal") return "saas";
  return intent;
}


/** Resolve o blueprint COMPLETO do projeto — chamado antes do gerador. */
export function resolveBlueprint(prompt: string): ProjectBlueprint {
  const categoria = detectCategory(prompt);
  const base = CATEGORY_BLUEPRINTS[categoria] as ProjectBlueprint;
  const niche: NicheBlueprint | null = detectNiche(prompt);
  console.log(`[niche-trace] resolveBlueprint :: categoria=${categoria} blueprintNiche=${niche?.slug ?? "-"} modules=[${(niche?.modules ?? []).map((m) => m.name).join(",")}]`);

  const paginas = [...(base.paginas ?? [])];
  const modulos = [...(base.modulos ?? [])];
  const entidades = [...(base.entidades ?? [])];
  const relacionamentos: string[] = [];

  if (niche && (categoria === "saas" || categoria === "internal" || categoria === "app" || categoria === "marketplace")) {
    // Injeta módulos e entidades do nicho.
    for (const m of niche.modules) {
      modulos.push(m.name);
      const ent = slugifyEntity(m.name);
      if (!entidades.includes(ent)) entidades.push(ent);
      relacionamentos.push(`${ent}.organization_id → organizations.id`);
    }
    // Páginas espelham os módulos do nicho.
    for (const m of niche.modules) {
      if (!paginas.includes(m.name)) paginas.push(m.name);
    }
  }

  return {
    tipo: base.tipo!,
    categoria,
    nicho: niche?.slug ?? null,
    publico: niche ? `Donos e equipe de ${niche.label.replace(/^SaaS( de| Veterinário)?\s*/i, "")}` : "Empresas do segmento",
    objetivo: niche?.objective ?? "Entregar produto digital completo do segmento.",
    camadas: base.camadas ?? [],
    layers: categoria === "saas" ? ["marketing", "auth", "product"]
          : categoria === "marketplace" ? ["marketing", "auth", "product"]
          : categoria === "app" ? ["auth", "product"]
          : categoria === "internal" ? ["auth", "product"]
          : ["marketing"],
    paginas,
    modulos,
    entidades,
    relacionamentos,
    componentesVisuais: base.componentesVisuais ?? [],
    fluxos: base.fluxos ?? [],
  };
}

function slugifyEntity(name: string): string {
  return name.toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

// ─── Auditoria do blueprint ─────────────────────────────────────
export type BlueprintAudit = {
  ok: boolean;
  errors: string[];      // erros críticos → BLOCK_GENERATION
  warnings: string[];
  checks: Record<string, boolean>;
};

export function auditBlueprint(bp: ProjectBlueprint | null | undefined): BlueprintAudit {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!bp) {
    return {
      ok: false,
      errors: ["BLUEPRINT_MISSING: gerador acionado sem blueprint. BLOCK_GENERATION."],
      warnings: [],
      checks: {},
    };
  }

  const checks = {
    tipo: !!bp.tipo,
    categoria: !!bp.categoria,
    paginas: bp.paginas.length >= (bp.categoria === "web" ? 1 : 4),
    modulos: bp.categoria === "web" ? true : bp.modulos.length >= 3,
    entidades: bp.categoria === "web" ? true : bp.entidades.length >= 3,
    fluxos: bp.fluxos.length >= 1,
    saasCamadas: bp.categoria !== "saas" || (bp.camadas.includes("Landing") && bp.camadas.includes("Auth") && bp.camadas.includes("App")),
    // R24 — SaaS composto por 3 camadas obrigatórias.
    saasLayers: bp.categoria !== "saas" || (
      bp.layers.length === 3 &&
      bp.layers.includes("marketing") &&
      bp.layers.includes("auth") &&
      bp.layers.includes("product")
    ),
    nichoConsistente: !bp.nicho || bp.modulos.length >= 4,
  };

  if (!checks.tipo) errors.push("BLUEPRINT_INCOMPLETE: tipo ausente.");
  if (!checks.categoria) errors.push("BLUEPRINT_INCOMPLETE: categoria ausente.");
  if (!checks.paginas) errors.push("BLUEPRINT_INCOMPLETE: páginas insuficientes.");
  if (!checks.modulos) errors.push("BLUEPRINT_INCOMPLETE: módulos insuficientes.");
  if (!checks.entidades) errors.push("BLUEPRINT_INCOMPLETE: entidades insuficientes.");
  if (!checks.saasCamadas) errors.push("BLUEPRINT_INCOMPLETE: SaaS sem camadas Landing+Auth+App.");
  if (!checks.saasLayers) errors.push("BLUEPRINT_INCOMPLETE: SaaS deve conter layers=[marketing,auth,product]. BLOCK_GENERATION.");

  if (!checks.nichoConsistente) warnings.push("Nicho detectado mas com poucos módulos.");
  if (!checks.fluxos) warnings.push("Nenhum fluxo declarado.");

  return { ok: errors.length === 0, errors, warnings, checks };
}

/** Pergunta de consistência: "uma equipe real construiria isto?" */
export function isBuildableByRealTeam(bp: ProjectBlueprint): boolean {
  return (
    bp.entidades.length >= 3 &&
    bp.paginas.length >= 3 &&
    bp.fluxos.length >= 1 &&
    (bp.categoria === "web" || bp.modulos.length >= 3)
  );
}

/** Bloco textual para injeção em prompts do planner/spec. */
export function renderBlueprint(bp: ProjectBlueprint): string {
  return `═══ BLUEPRINT DO PROJETO ═══
Tipo: ${bp.tipo} · Categoria: ${bp.categoria}${bp.nicho ? ` · Nicho: ${bp.nicho}` : ""}
Público: ${bp.publico}
Objetivo: ${bp.objetivo}
Camadas: ${bp.camadas.join(" · ")}
Páginas: ${bp.paginas.join(", ")}
Módulos: ${bp.modulos.join(", ")}
Entidades: ${bp.entidades.join(", ")}
Relacionamentos: ${bp.relacionamentos.join(" · ") || "—"}
Componentes visuais: ${bp.componentesVisuais.join(", ")}
Fluxos principais: ${bp.fluxos.join(" · ")}
Regra: gerar EXATAMENTE esta arquitetura. Nenhuma página, módulo ou entidade pode ser omitida.`;
}

export const BLUEPRINT_RESOLVER_DIRECTIVE = `═══ REGRA 22 — BLUEPRINT RESOLVER (obrigatório antes do gerador) ═══
Nenhum projeto é gerado direto do prompt. Fluxo canônico:
  Usuário → Classificador → resolveBlueprint() → auditBlueprint() → Gerador → Auditor.
Se auditBlueprint().ok === false → BLOCK_GENERATION com motivo BLUEPRINT_MISSING/INCOMPLETE.
O blueprint define: tipo, nicho, público, objetivo, camadas, páginas, módulos, entidades,
relacionamentos, componentes visuais e fluxos. O gerador recebe a PLANTA — não improvisa.
Pergunta de consistência antes de liberar: "Uma equipe real construiria este produto com
esta arquitetura?" Se não, recalcular via resolveBlueprint().`;
