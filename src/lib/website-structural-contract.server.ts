/**
 * NEXORA — WEBSITE STRUCTURAL CONTRACT
 *
 * Corrige a perda estrutural entre PLANEJAMENTO (Documento Mestre / SiteMap /
 * pageBlueprints) e GERAÇÃO (UI Composer):
 *
 *  - páginas internas de WEBSITE deixam de cair no ramo CRUD (detail/tabs/
 *    timeline/activity-feed) e passam a nascer da arquitetura de conteúdo;
 *  - cada página tem um MÍNIMO estrutural (nunca "uma seção só");
 *  - o que foi planejado é comparado com o que foi gerado (auditoria).
 *
 * Este módulo NÃO inventa conteúdo: ele só garante que os papéis narrativos
 * planejados existam. A copy continua vindo do Documento Mestre.
 */

export type WebsitePageContract = {
  slug: string;
  pageType: string;
  purpose: string;
  minSections: number;
  targetSections: number;
  plannedKinds: string[];
};

export type StructuralIntegrityReport = {
  ok: boolean;
  siteType: string;
  pages: Array<{
    slug: string;
    planned: number;
    generated: number;
    missing: string[];
    repaired: string[];
    status: "OK" | "REPAIRED" | "STRUCTURAL_LOSS";
  }>;
  losses: string[];
};

/**
 * Papéis narrativos por tipo de página de conteúdo (não-CRUD).
 *
 * NEXORA — CONTRATO DE SITE (obrigatório em projetos WEBSITE/LANDING):
 *   título + texto principal + primeira imagem + área de depoimentos
 *   ("O que nossos clientes falam sobre <nome>") + mais texto e imagens
 *   ao longo da página. `testimonials` é papel OBRIGATÓRIO em toda página
 *   de conteúdo de site (não se aplica a SaaS/Application).
 */
const CONTENT_FLOW: Record<string, string[]> = {
  home: ["hero", "intro", "benefits", "services", "proof", "testimonials", "about", "cta"],
  about: ["hero", "story", "values", "team", "proof", "testimonials", "cta"],
  services: ["hero", "services", "process", "benefits", "testimonials", "faq", "cta"],
  pricing: ["hero", "pricing", "benefits", "testimonials", "faq", "cta"],
  features: ["hero", "features", "benefits", "how-it-works", "testimonials", "cta"],
  product: ["hero", "product-value", "features", "proof", "testimonials", "cta"],
  portfolio: ["hero", "projects", "process", "proof", "testimonials", "cta"],
  gallery: ["hero", "gallery-context", "highlights", "testimonials", "cta"],
  menu: ["hero", "menu", "highlights", "atmosphere", "testimonials", "cta"],
  booking: ["hero", "booking-form", "hours", "location", "testimonials", "faq"],
  blog: ["hero", "featured-content", "latest-content", "testimonials", "authors-topics"],
  catalog: ["hero", "categories", "featured-products", "filters-search", "testimonials", "cta"],
  team: ["hero", "team", "credentials", "values", "testimonials", "cta"],
  location: ["hero", "map", "hours", "channels", "testimonials", "cta"],
  contact: ["hero", "contact-form", "channels", "hours", "testimonials", "map"],
  content: ["hero", "context", "benefits", "proof", "testimonials", "cta"],
};

/**
 * DEPRECADO COMO AUTORIDADE (Unique Architecture Engine).
 * Mantido apenas para compatibilidade com projetos legados sem blueprint dinâmico.
 * Quando existe blueprint derivado da intenção, NENHUM papel é forçado.
 */
export const WEBSITE_MANDATORY_KINDS = ["hero", "testimonials"] as const;

/** Título canônico da área de depoimentos de um site. */
export function testimonialsTitleFor(siteName?: string | null): string {
  const name = String(siteName ?? "").trim();
  return name
    ? `O que nossos clientes falam sobre ${name}`
    : "O que nossos clientes falam sobre nós";
}

const MIN_BY_PAGETYPE: Record<string, number> = {
  home: 8,
  contact: 5,
  booking: 5,
  gallery: 5,
  blog: 5,
};

const DEFAULT_MIN = 5;
const DEFAULT_TARGET = 7;


export function isMarketingSite(projectType?: string | null): boolean {
  return projectType === "website" || projectType === "landing_page";
}

/** Página de conteúdo (site) — nunca CRUD. */
export function isWebsiteContentPage(
  projectType: string | undefined | null,
  page: { slug?: string; type?: string; meta?: Record<string, unknown> },
): boolean {
  if (!isMarketingSite(projectType)) return false;
  const t = String(page.type ?? "").toLowerCase();
  if (t === "auth") return false;
  const origin = String((page.meta as { origin?: string } | undefined)?.origin ?? "");
  return t === "content" || t === "detail" || origin === "master_document";
}

export function contractForPage(
  page: { slug?: string; type?: string; meta?: Record<string, unknown> },
  blueprint?: { pageType?: string; sections?: string[]; purpose?: string } | null,
): WebsitePageContract {
  const slug = String(page.slug ?? "").replace(/^\/+|\/+$/g, "").toLowerCase() || "home";
  const pageType = (blueprint?.pageType || inferPageType(slug)).toLowerCase();
    // AUTORIDADE: blueprint dinâmico derivado da intenção. CONTENT_FLOW e
  // MIN_BY_PAGETYPE só entram quando NÃO existe arquitetura derivada (legado).
  const dynamic = dedupe(blueprint?.sections ?? []);
  if (dynamic.length > 0) {
    return {
      slug,
      pageType,
      purpose: blueprint?.purpose || `Página ${slug}`,
      minSections: dynamic.length,
      targetSections: dynamic.length,
      plannedKinds: dynamic,
    };
  }
  const flow = CONTENT_FLOW[pageType] ?? CONTENT_FLOW.content;
  const planned = dedupe(flow);
  const minSections = MIN_BY_PAGETYPE[pageType] ?? DEFAULT_MIN;
  return {
    slug,
    pageType,
    purpose: blueprint?.purpose || `Página ${slug}`,
    minSections,
    targetSections: Math.max(minSections, DEFAULT_TARGET),
    plannedKinds: planned,
  };
}

function inferPageType(slug: string): string {
  const s = slug.toLowerCase();
  if (!s || s === "home" || s === "index" || s === "inicio") return "home";
  if (/sobre|about|quem-somos|historia/.test(s)) return "about";
  if (/servi|service|solucoes/.test(s)) return "services";
  if (/preco|precos|plano|planos|pricing/.test(s)) return "pricing";
  if (/recurso|feature|funcionalidade/.test(s)) return "features";
  if (/produto|product/.test(s)) return "product";
  if (/portfolio|projetos|cases|trabalhos/.test(s)) return "portfolio";
  if (/galeria|gallery|fotos/.test(s)) return "gallery";
  if (/cardapio|menu/.test(s)) return "menu";
  if (/agendamento|reserva|booking|agendar/.test(s)) return "booking";
  if (/blog|noticias|artigos/.test(s)) return "blog";
  if (/catalogo|catalog|loja|produtos/.test(s)) return "catalog";
  if (/equipe|team|profissionais/.test(s)) return "team";
  if (/local|onde-estamos|endereco|unidades/.test(s)) return "location";
  if (/contato|contact|fale/.test(s)) return "contact";
  return "content";
}

function dedupe(list: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const k of list) {
    const key = String(k || "").trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

/**
 * Completa uma página até o mínimo estrutural usando SOMENTE papéis planejados
 * (contrato) que ainda não foram materializados. Retorna os kinds adicionados.
 */
export function fillToMinimum(
  contract: WebsitePageContract,
  presentKinds: string[],
): string[] {
  const present = new Set(presentKinds);
  const added: string[] = [];
  for (const kind of contract.plannedKinds) {
    if (present.size + added.length >= contract.minSections) break;
    if (present.has(kind) || added.includes(kind)) continue;
    added.push(kind);
  }
  // Papéis obrigatórios SÓ quando o contrato dinâmico os planejou.
  for (const kind of WEBSITE_MANDATORY_KINDS) {
    if (kind === "hero") continue;
    if (!contract.plannedKinds.includes(kind)) continue;
    if (present.has(kind) || added.includes(kind)) continue;
    added.push(kind);
  }
  return added;

}

/** Remove seções duplicadas de papel único (hero/footer aparecendo 2x). */
export function dedupeSingletonSections<T extends { kind?: string }>(sections: T[]): T[] {
  const singletons = new Set(["hero", "footer", "cta"]);
  const seen = new Set<string>();
  const out: T[] = [];
  for (const s of sections) {
    const k = String(s?.kind ?? "").toLowerCase();
    if (singletons.has(k)) {
      if (seen.has(k)) continue;
      seen.add(k);
    }
    out.push(s);
  }
  return out;
}

/** PLANEJADO × GERADO — a auditoria que faltava na cadeia. */
export function auditStructuralIntegrity(
  siteType: string,
  pages: Array<{ slug?: string; type?: string; sections?: Array<{ kind?: string }> ; meta?: Record<string, unknown> }>,
  contracts: Map<string, WebsitePageContract>,
): StructuralIntegrityReport {
  const report: StructuralIntegrityReport = { ok: true, siteType, pages: [], losses: [] };
  for (const p of pages) {
    const slug = String(p.slug ?? "").replace(/^\/+|\/+$/g, "").toLowerCase() || "home";
    const contract = contracts.get(slug);
    if (!contract) continue;
    const kinds = (p.sections ?? []).map((s) => String(s?.kind ?? ""));
    const missing = contract.plannedKinds
      .slice(0, contract.minSections)
      .filter((k) => !kinds.includes(k));
    const status: "OK" | "REPAIRED" | "STRUCTURAL_LOSS" =
      kinds.length >= contract.minSections ? "OK" : "STRUCTURAL_LOSS";
    if (status === "STRUCTURAL_LOSS") {
      report.ok = false;
      report.losses.push(
        `${slug}: geradas ${kinds.length} seções, mínimo estrutural ${contract.minSections}`,
      );
    }
    report.pages.push({
      slug,
      planned: contract.plannedKinds.length,
      generated: kinds.length,
      missing,
      repaired: [],
      status,
    });
  }
  return report;
}
