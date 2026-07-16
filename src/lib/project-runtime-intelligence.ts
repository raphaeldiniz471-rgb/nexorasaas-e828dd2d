/**
 * Marco 4 — Runtime Intelligence Engine.
 *
 * Simula a utilização do projeto renderizado antes da persistência:
 * navegação, rotas, dashboard, CRUD, banco, KPIs, gráficos, estados,
 * responsividade, performance, segurança e integridade.
 *
 * Reprova com códigos bloqueantes: RUNTIME_NAVIGATION_FAILED, BROKEN_ROUTE,
 * CRUD_INCOMPLETE, INVALID_KPI, INVALID_CHART, EMPTY_STATE_MISSING,
 * RESPONSIVE_FAILED, AUTH_FLOW_FAILED, ORPHAN_COMPONENT, ORPHAN_PAGE,
 * ORPHAN_ENTITY, BROKEN_MENU, INVALID_PERMISSION, INVALID_SESSION,
 * PERFORMANCE_FAILED, DATABASE_INCONSISTENT.
 */
import type { NichePack } from "./niche-library.server";
import type { RenderedProject } from "./project-render-engine";

export type RuntimeAudit = {
  status: "APPROVED" | "BLOCK_DELIVERY";
  errorCode: string | null;
  criticalErrors: string[];
  checks: Array<{ area: string; ok: boolean; detail?: string }>;
  score: number;
};

const REQUIRED_AUTH_SLUGS = ["/login", "/signup", "/recuperar-senha"];
const REQUIRED_LANDING_SECTIONS = ["hero", "benefits", "features", "how-it-works", "cta-final"];
const REQUIRED_DASH_SECTIONS = ["kpi-grid", "activity-feed", "quick-actions"];
const REQUIRED_STATES = ["empty", "loading", "error"];
const VIEWPORTS = ["desktop", "tablet", "mobile"] as const;

type ProjectLike = RenderedProject & { ui?: unknown };

export function validateRuntimeExperience(
  pack: NichePack | null,
  project: ProjectLike,
): RuntimeAudit {
  const errors: string[] = [];
  const checks: RuntimeAudit["checks"] = [];
  const push = (code: string, detail: string) => errors.push(`${code}: ${detail}`);
  const check = (area: string, ok: boolean, detail?: string) => checks.push({ area, ok, detail });

  // 1) Navegação essencial + Auth flow
  const landingKinds = project.landing?.sections?.map((s) => s.kind) ?? [];
  const heroOk = landingKinds.includes("hero");
  if (!heroOk) push("RUNTIME_NAVIGATION_FAILED", "hero ausente na landing");
  check("landing.hero", heroOk);

  const heroProps = (project.landing?.sections?.find((s) => s.kind === "hero")?.props ?? {}) as Record<string, unknown>;
  const primaryCta = (heroProps.primaryCta ?? {}) as { href?: string; label?: string };
  const secondaryCta = (heroProps.secondaryCta ?? {}) as { href?: string; label?: string };
  const ctaSignupOk = primaryCta.href === "/signup";
  const ctaLoginOk = secondaryCta.href === "/login";
  if (!ctaSignupOk) push("AUTH_FLOW_FAILED", "CTA 'Criar conta' não aponta para /signup");
  if (!ctaLoginOk) push("AUTH_FLOW_FAILED", "CTA 'Entrar' não aponta para /login");
  check("auth.cta", ctaSignupOk && ctaLoginOk);

  const authSlugs = [project.auth?.login?.slug, project.auth?.signup?.slug, project.auth?.recovery?.slug];
  for (const s of REQUIRED_AUTH_SLUGS) {
    if (!authSlugs.includes(s)) push("AUTH_FLOW_FAILED", `rota ${s} ausente`);
  }
  check("auth.routes", REQUIRED_AUTH_SLUGS.every((s) => authSlugs.includes(s)));

  // 2) Rotas: sem duplicadas, sem quebradas
  const allPages = [
    { slug: "/", type: "landing" },
    project.auth?.login, project.auth?.signup, project.auth?.recovery,
    project.dashboard,
    ...(project.modules ?? []),
  ].filter(Boolean) as Array<{ slug: string; type: string }>;
  const slugs = allPages.map((p) => p.slug);
  const dup = slugs.filter((s, i) => slugs.indexOf(s) !== i);
  if (dup.length) push("BROKEN_ROUTE", `rotas duplicadas: ${[...new Set(dup)].join(", ")}`);
  if (slugs.some((s) => !s || !s.startsWith("/"))) push("BROKEN_ROUTE", "slug inválido detectado");
  check("routes.unique", dup.length === 0);

  // 3) Dashboard protegido + estruturas
  const dashPrivate = project.dashboard?.access === "private";
  if (!dashPrivate) push("AUTH_FLOW_FAILED", "dashboard não é privado");
  const dashKinds = project.dashboard?.sections?.map((s) => s.kind) ?? [];
  const missingDash = REQUIRED_DASH_SECTIONS.filter((k) => !dashKinds.includes(k));
  if (missingDash.length) push("BROKEN_MENU", `dashboard sem seções: ${missingDash.join(",")}`);
  check("dashboard.sections", missingDash.length === 0);

  // Sidebar / topbar / navegação
  const nav = project.navigation ?? [];
  if (!nav.length) push("BROKEN_MENU", "navegação vazia");
  check("dashboard.navigation", nav.length > 0);

  // 4) Landing sections mínimas
  const missingLanding = REQUIRED_LANDING_SECTIONS.filter((k) => !landingKinds.includes(k));
  if (missingLanding.length) push("RUNTIME_NAVIGATION_FAILED", `landing sem: ${missingLanding.join(",")}`);
  check("landing.sections", missingLanding.length === 0);

  // 5) CRUD por módulo — todo módulo deve ter list + form + filtros
  const modules = project.modules ?? [];
  for (const m of modules) {
    const kinds = m.sections?.map((s) => s.kind) ?? [];
    const hasList = kinds.some((k) => k === "table" || k === "list" || k === "gallery" || k === "calendar");
    const hasForm = kinds.includes("form") || kinds.includes("detail");
    if (!hasList || !hasForm) {
      push("CRUD_INCOMPLETE", `${m.slug}: list=${hasList} form=${hasForm}`);
    }
  }
  check("crud.modules", !errors.some((e) => e.startsWith("CRUD_INCOMPLETE")));

  // 6) Banco: entidades presentes, sem órfãs
  const entities = project.entities ?? [];
  if (pack) {
    const missingEnt = pack.entities.filter((e) => !entities.includes(e));
    if (missingEnt.length) push("DATABASE_INCONSISTENT", `entidades faltando: ${missingEnt.join(",")}`);
    const orphanEnt = entities.filter((e) => !pack.entities.includes(e));
    if (orphanEnt.length) push("ORPHAN_ENTITY", `entidades órfãs: ${orphanEnt.join(",")}`);
    // Módulos órfãos (não estão no pack)
    const orphanMod = modules.map((m) => m.title).filter((t) => !pack.modules.includes(t));
    if (orphanMod.length) push("ORPHAN_PAGE", `módulos órfãos: ${orphanMod.join(",")}`);
  }
  check("db.entities", entities.length > 0);

  // 7) KPIs válidos
  const kpis = project.kpis ?? [];
  if (!kpis.length) push("INVALID_KPI", "nenhum KPI definido");
  for (const k of kpis) {
    if (typeof k !== "string" || !k.trim()) { push("INVALID_KPI", "KPI inválido"); break; }
  }
  check("kpis", kpis.length > 0);

  // 8) Gráficos
  const chartKinds = (project.dashboard?.sections ?? []).map((s) => s.kind).filter((k) => k.startsWith("chart-"));
  if (pack && pack.charts.length && !chartKinds.length) push("INVALID_CHART", "dashboard sem gráficos");
  check("charts", !pack?.charts.length || chartKinds.length > 0);

  // 9) Estados da interface — declarados no projeto (ou implícitos via ui blueprint)
  const blob = JSON.stringify(project).toLowerCase();
  const missingStates = REQUIRED_STATES.filter((s) => !blob.includes(s === "empty" ? "empty" : s));
  if (missingStates.length) push("EMPTY_STATE_MISSING", `estados ausentes: ${missingStates.join(",")}`);
  check("states", missingStates.length === 0);

  // 10) Responsividade — UI blueprint declara desktop/tablet/mobile
  const ui = (project as { ui?: { landing?: { desktop?: string; tablet?: string; mobile?: string } } }).ui;
  const respOk = !!(ui?.landing?.desktop && ui.landing.tablet && ui.landing.mobile);
  if (!respOk) push("RESPONSIVE_FAILED", "layouts desktop/tablet/mobile ausentes");
  check("responsive", respOk);

  // 11) Performance — sem seções duplicadas na landing
  const dupSec = landingKinds.filter((k, i) => landingKinds.indexOf(k) !== i);
  if (dupSec.length) push("PERFORMANCE_FAILED", `seções duplicadas: ${[...new Set(dupSec)].join(",")}`);
  check("performance", dupSec.length === 0);

  // 12) Segurança — módulos são privados
  const publicModules = modules.filter((m) => m.access !== "private");
  if (publicModules.length) push("INVALID_PERMISSION", `módulos não protegidos: ${publicModules.map((m) => m.slug).join(",")}`);
  check("security.modules", publicModules.length === 0);

  // 13) Sessão — auth pages são públicas
  const authPublic = [project.auth?.login, project.auth?.signup, project.auth?.recovery]
    .filter((p) => p && p.access !== "public");
  if (authPublic.length) push("INVALID_SESSION", "páginas de auth não são públicas");
  check("security.session", authPublic.length === 0);

  // 14) Integridade — componentes órfãos (kinds sem correspondência esperada)
  if (pack && landingKinds.some((k) => !REQUIRED_LANDING_SECTIONS.concat(["testimonials", "plans", "faq"]).includes(k))) {
    push("ORPHAN_COMPONENT", "seção fora do UIBlueprint");
  }

  // Viewports simulados (verificação estrutural — cada breakpoint deve existir no UI)
  for (const vp of VIEWPORTS) {
    if (!ui?.landing?.[vp]) { push("RESPONSIVE_FAILED", `viewport ${vp} ausente`); break; }
  }

  const status = errors.length ? "BLOCK_DELIVERY" : "APPROVED";
  const errorCode = errors[0]?.split(":")[0] ?? null;
  const score = Math.max(0, 100 - errors.length * 6);
  return { status, errorCode, criticalErrors: errors, checks, score };
}
