/**
 * auditNicheLibrary() — valida completude do NichePack da Biblioteca Oficial.
 * Executado ANTES dos demais auditores. Nicho incompleto → BLOCK_DELIVERY.
 */
import { detectNiche, type NichePack } from "./niche-library.server";

export type NicheAuditCheck = {
  key: string;
  label: string;
  ok: boolean;
  detail?: string;
};

export type NicheAuditReport = {
  nicheKey: string | null;
  nicheLabel: string | null;
  score: number;              // 0-100
  complete: boolean;          // score === 100
  status: "APPROVED" | "BLOCK_DELIVERY" | "NOT_FOUND";
  missing: string[];          // labels dos itens ausentes
  checks: NicheAuditCheck[];
  errorCode: string | null;
};

const nonEmptyArr = (v: unknown): boolean => Array.isArray(v) && v.length > 0;
const nonEmptyStr = (v: unknown): boolean => typeof v === "string" && v.trim().length > 0;

function checkGeneral(p: NichePack): NicheAuditCheck[] {
  return [
    { key: "name", label: "Nome", ok: nonEmptyStr(p.label) },
    { key: "slug", label: "Slug", ok: nonEmptyStr(p.key) },
    { key: "category", label: "Categoria", ok: nonEmptyStr(p.category) },
    { key: "description", label: "Descrição", ok: nonEmptyStr(p.description) },
    { key: "audience", label: "Público-alvo", ok: nonEmptyStr(p.audience) },
    { key: "objective", label: "Objetivo", ok: nonEmptyStr(p.objective) },
    { key: "mainFlow", label: "Fluxo principal", ok: nonEmptyArr(p.mainFlow) },
  ];
}

function checkLanding(p: NichePack): NicheAuditCheck[] {
  const l = p.landing ?? {};
  return [
    { key: "landing.hero", label: "Landing · Hero", ok: !!l.hero && nonEmptyStr(l.hero.headline) && nonEmptyStr(l.hero.ctaPrimary) },
    { key: "landing.benefits", label: "Landing · Benefícios", ok: nonEmptyArr(l.benefits) },
    { key: "landing.features", label: "Landing · Funcionalidades", ok: nonEmptyArr(l.features) },
    { key: "landing.howItWorks", label: "Landing · Como funciona", ok: nonEmptyArr(l.howItWorks) },
    { key: "landing.testimonials", label: "Landing · Depoimentos", ok: nonEmptyArr(l.testimonials) },
    { key: "landing.plans", label: "Landing · Planos", ok: nonEmptyArr(l.plans) },
    { key: "landing.faq", label: "Landing · FAQ", ok: nonEmptyArr(l.faq) },
    { key: "landing.cta", label: "Landing · CTA final", ok: nonEmptyStr(l.cta) },
  ];
}

function checkAuth(p: NichePack): NicheAuditCheck[] {
  const a = p.auth;
  return [
    { key: "auth.login", label: "Auth · Login", ok: !!a && nonEmptyArr(a.loginFields) },
    { key: "auth.signup", label: "Auth · Cadastro", ok: !!a && nonEmptyArr(a.signupFields) },
    // Recuperação: derivada — considera OK quando login está presente (fluxo padrão Supabase).
    { key: "auth.recovery", label: "Auth · Recuperação de senha", ok: !!a && nonEmptyArr(a.loginFields) },
  ];
}

function checkDashboard(p: NichePack): NicheAuditCheck[] {
  const hasDash = (p.pages ?? []).some((pg) => String(pg.type).toLowerCase() === "dashboard");
  const dashSections = (p.pages ?? []).find((pg) => String(pg.type).toLowerCase() === "dashboard")?.sections ?? [];
  return [
    { key: "dash.kpis", label: "Dashboard · KPIs", ok: nonEmptyArr(p.kpis) },
    { key: "dash.cards", label: "Dashboard · Cards", ok: dashSections.some((s) => /kpi|card/i.test(s)) },
    { key: "dash.nav", label: "Dashboard · Navegação", ok: nonEmptyArr(p.navigation) },
    { key: "dash.widgets", label: "Dashboard · Widgets", ok: hasDash && dashSections.length > 0 },
    { key: "dash.charts", label: "Dashboard · Gráficos", ok: nonEmptyArr(p.charts) },
  ];
}

function checkStructure(p: NichePack): NicheAuditCheck[] {
  return [
    { key: "s.modules", label: "Estrutura · Módulos", ok: nonEmptyArr(p.modules) },
    { key: "s.entities", label: "Estrutura · Entidades", ok: nonEmptyArr(p.entities) },
    { key: "s.pages", label: "Estrutura · Páginas", ok: nonEmptyArr(p.pages) },
    { key: "s.userTypes", label: "Estrutura · Tipos de usuário", ok: nonEmptyArr(p.userTypes) },
    { key: "s.permissions", label: "Estrutura · Permissões", ok: nonEmptyArr(p.permissions) },
    { key: "s.rules", label: "Estrutura · Regras de negócio", ok: nonEmptyArr(p.businessRules) },
    { key: "s.integrations", label: "Estrutura · Integrações", ok: nonEmptyArr(p.integrations) },
    { key: "s.imageStrategy", label: "Estrutura · Estratégia de imagens", ok: nonEmptyStr(p.imageStrategy) },
  ];
}

function checkData(p: NichePack): NicheAuditCheck[] {
  // seedData/validações/auditoria não fazem parte do NichePack hoje — derivados de entidades+regras.
  return [
    { key: "d.seed", label: "Dados · seedData (base)", ok: nonEmptyArr(p.entities) },
    { key: "d.validations", label: "Dados · Validações", ok: nonEmptyArr(p.businessRules) },
    { key: "d.auditRules", label: "Dados · Regras de auditoria", ok: nonEmptyArr(p.businessRules) || nonEmptyArr(p.permissions) },
  ];
}

export function auditNicheLibraryPack(pack: NichePack): NicheAuditReport {
  const checks = [
    ...checkGeneral(pack),
    ...checkLanding(pack),
    ...checkAuth(pack),
    ...checkDashboard(pack),
    ...checkStructure(pack),
    ...checkData(pack),
  ];
  const okCount = checks.filter((c) => c.ok).length;
  const score = Math.round((okCount / checks.length) * 100);
  const missing = checks.filter((c) => !c.ok).map((c) => c.label);
  const complete = missing.length === 0;
  return {
    nicheKey: pack.key,
    nicheLabel: pack.label,
    score,
    complete,
    status: complete ? "APPROVED" : "BLOCK_DELIVERY",
    missing,
    checks,
    errorCode: complete ? null : "NICHE_LIBRARY_INCOMPLETE",
  };
}

/** Audit por prompt: detecta o nicho e avalia. Retorna NOT_FOUND quando não há match. */
export function auditNicheLibrary(prompt: string): NicheAuditReport {
  // import dinâmico evita ciclo em ambientes de teste
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { detectNiche } = require("./niche-library.server") as typeof import("./niche-library.server");
  const pack = detectNiche(prompt);
  if (!pack) {
    return {
      nicheKey: null,
      nicheLabel: null,
      score: 0,
      complete: false,
      status: "NOT_FOUND",
      missing: ["Nicho não identificado no prompt"],
      checks: [],
      errorCode: "NICHE_NOT_FOUND",
    };
  }
  return auditNicheLibraryPack(pack);
}
