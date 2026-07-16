/**
 * Marco 2 — auditRender().
 *
 * Compara o projeto renderizado (spec gerado) com o NichePack de origem.
 * Se algum item obrigatório do nicho não aparece → BLOCK_DELIVERY.
 *
 * Checagens:
 *  - Todos os módulos do nicho renderizados?
 *  - Todos os KPIs aparecem?
 *  - Landing possui todas as seções obrigatórias?
 *  - Navegação corresponde ao nicho?
 *  - Dashboard é do nicho (kpi-grid + gráficos + kpis do pack)?
 *  - Imagens referenciam o nicho (não genéricas)?
 *  - Sem componentes genéricos indevidos (Users/Products/Metrics quando não pertence)?
 *  - Sem elementos de outros nichos (cross-contamination)?
 */
import type { NichePack } from "./niche-library.server";
import { NICHE_LIBRARY } from "./niche-library.server";

type Loose = Record<string, unknown>;
const arr = (v: unknown): Loose[] => (Array.isArray(v) ? (v as Loose[]) : []);
const str = (v: unknown) => (v == null ? "" : String(v));

const LANDING_REQUIRED = [
  "hero", "benefits", "features", "how-it-works", "testimonials", "plans", "faq", "cta-final",
];

const GENERIC_MODULE_NAMES = new Set([
  "users", "usuarios", "usuários", "products", "produtos", "metrics", "métricas",
  "sessions", "sessões", "generic", "template",
]);

export type RenderAuditCheck = { key: string; label: string; ok: boolean; detail?: string };
export type RenderAuditReport = {
  status: "APPROVED" | "BLOCK_DELIVERY" | "SKIPPED";
  errorCode: string | null;
  score: number;
  checks: RenderAuditCheck[];
  missing: string[];
  criticalErrors: string[];
};

function norm(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

export function auditRender(spec: unknown, pack: NichePack | null): RenderAuditReport {
  if (!pack) {
    return { status: "SKIPPED", errorCode: null, score: 0, checks: [], missing: [], criticalErrors: [] };
  }

  const specObj = (spec ?? {}) as Loose;
  const pages = arr(specObj.pages);
  const modulesSpec = arr(specObj.modules).map((m) => norm(str(m.label ?? m.name)));
  const navSpec = arr(specObj.navigation).map((n) => norm(str(n.label ?? n)));
  const entitiesSpec = arr(specObj.entities).map((e) => norm(str(e.name ?? e)));

  const landing = pages.find((p) => {
    const t = str(p.type).toLowerCase();
    return t === "landing" || ["/", "", "home", "landing"].includes(str(p.slug).toLowerCase());
  });
  const dash = pages.find((p) => str(p.type).toLowerCase() === "dashboard");
  const landingKinds = arr(landing?.sections).map((s) => norm(str(s.kind)));
  const dashKinds = arr(dash?.sections).map((s) => norm(str(s.kind)));
  const dashKpiItems = arr((arr(dash?.sections).find((s) => /kpi/.test(norm(str(s.kind)))))?.props as Loose)
    ? arr(((arr(dash?.sections).find((s) => /kpi/.test(norm(str(s.kind)))))?.props as Loose)?.items).map((x) => norm(str(x)))
    : [];

  const packModulesN = pack.modules.map(norm);
  const packKpisN = pack.kpis.map(norm);
  const packNavN = pack.navigation.map(norm);

  // 1) Módulos
  const missingModules = packModulesN.filter((m) => !modulesSpec.some((s) => s.includes(m) || m.includes(s)));
  // 2) KPIs
  const missingKpis = packKpisN.filter((k) => !dashKpiItems.some((s) => s.includes(k) || k.includes(s)));
  // 3) Landing
  const missingLanding = LANDING_REQUIRED.filter((k) => !landingKinds.some((s) => s.includes(k)));
  // 4) Navegação
  const missingNav = packNavN.filter((n) => !navSpec.some((s) => s.includes(n) || n.includes(s)));
  // 5) Dashboard do nicho: precisa kpi-grid + ao menos um gráfico do pack
  const hasKpiGrid = dashKinds.some((k) => /kpi/.test(k));
  const hasChart = pack.charts.some((c) => dashKinds.some((k) => k.includes(norm(c))));
  // 6) Imagens do nicho
  const imgAlts: string[] = [];
  for (const p of pages) for (const s of arr(p.sections)) {
    const props = (s.props as Loose | undefined) ?? {};
    const alt = str((props.image as Loose | undefined)?.alt ?? props.imageAlt ?? "");
    if (alt) imgAlts.push(norm(alt));
  }
  const nicheHints = [pack.key, norm(pack.label), ...pack.entities.map(norm)];
  const imagesOk = imgAlts.length === 0 || imgAlts.some((a) => nicheHints.some((h) => a.includes(h)));
  // 7) Módulos genéricos indevidos: só reprovamos se houver módulo genérico E ele NÃO pertence ao pack
  const badGeneric = modulesSpec.find((m) => GENERIC_MODULE_NAMES.has(m) && !packModulesN.some((p) => p.includes(m) || m.includes(p)));
  // 8) Cross-niche contamination: nome de módulo bate com outro nicho e não com o próprio
  const otherModules = new Set<string>();
  for (const other of NICHE_LIBRARY) {
    if (other.key === pack.key) continue;
    for (const m of other.modules) {
      const n = norm(m);
      if (!packModulesN.some((p) => p.includes(n) || n.includes(p))) otherModules.add(n);
    }
  }
  const contamination = modulesSpec.find((m) => otherModules.has(m));

  const checks: RenderAuditCheck[] = [
    { key: "modules", label: "Módulos do nicho renderizados", ok: missingModules.length === 0, detail: missingModules.join(", ") },
    { key: "kpis", label: "KPIs do nicho presentes no dashboard", ok: missingKpis.length === 0, detail: missingKpis.join(", ") },
    { key: "landing", label: "Landing possui todas as seções", ok: missingLanding.length === 0, detail: missingLanding.join(", ") },
    { key: "navigation", label: "Navegação corresponde ao nicho", ok: missingNav.length === 0, detail: missingNav.join(", ") },
    { key: "dashboard-kpi", label: "Dashboard com kpi-grid", ok: hasKpiGrid },
    { key: "dashboard-chart", label: "Dashboard com gráfico do nicho", ok: hasChart },
    { key: "images", label: "Imagens contextualizadas no nicho", ok: imagesOk },
    { key: "no-generic", label: "Sem componentes genéricos indevidos", ok: !badGeneric, detail: badGeneric ?? "" },
    { key: "no-contamination", label: "Sem elementos de outro nicho", ok: !contamination, detail: contamination ?? "" },
    { key: "entities", label: "Entidades do nicho presentes", ok: pack.entities.every((e) => entitiesSpec.some((s) => s.includes(norm(e)) || norm(e).includes(s))) },
  ];

  const okCount = checks.filter((c) => c.ok).length;
  const score = Math.round((okCount / checks.length) * 100);
  const failed = checks.filter((c) => !c.ok);
  const missing = failed.map((c) => c.label + (c.detail ? ` (${c.detail})` : ""));
  const criticalErrors = failed.map((c) => `RENDER_${c.key.toUpperCase()}: ${c.label}${c.detail ? ` — ${c.detail}` : ""}`);

  const approved = failed.length === 0;
  return {
    status: approved ? "APPROVED" : "BLOCK_DELIVERY",
    errorCode: approved ? null : "RENDER_MISMATCH",
    score,
    checks,
    missing,
    criticalErrors,
  };
}
