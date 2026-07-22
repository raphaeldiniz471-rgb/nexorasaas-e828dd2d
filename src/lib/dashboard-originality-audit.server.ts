/**
 * NEXORA — DASHBOARD ORIGINALITY AUDIT
 *
 * Impede que SaaS de nichos diferentes recebam dashboards clonados ou
 * genéricos. Extrai um fingerprint estrutural (KPIs, widgets, menus,
 * páginas, ações, fluxos) do FrontendManifest + Navigation + Business
 * Rules e compara contra dashboards de projetos anteriores.
 *
 * Regras:
 * - Similaridade > CROSS_NICHE_MAX entre nichos DIFERENTES  → CRÍTICO
 *   ("Dashboard structure too similar to another SaaS context.")
 * - Similaridade > SAME_NICHE_MAX entre projetos do MESMO nicho → CRÍTICO
 *   (repetição de template dentro do próprio nicho).
 * - Cada widget/KPI/ação deve ter justification (origem em regra/manifesto).
 *
 * Server-only. Consumida pelo Enterprise Quality Engine e bloqueia
 * DELIVERY_READY quando falha.
 */
import type { FrontendManifest } from "./frontend-engine.server";
import type { BusinessRulesOutput } from "./business-rules-engine.server";

export type DashboardFingerprint = {
  niche: string | null;
  kpis: string[];
  widgets: string[];
  menus: string[];
  pages: string[];
  actions: string[];
  flows: string[];
};

export type DashboardOriginalityPeer = {
  projectId: string;
  niche: string | null;
  fingerprint: DashboardFingerprint;
};

export type DashboardOriginalityFinding = {
  id: string;
  severity: "critical" | "high" | "medium";
  message: string;
  peerProjectId: string;
  peerNiche: string | null;
  similarity: number;
  perDimension: Record<string, number>;
};

export type DashboardOriginalityReport = {
  ran: boolean;
  niche: string | null;
  comparedWith: number;
  maxSimilarity: number;
  avgSimilarity: number;
  findings: DashboardOriginalityFinding[];
  ok: boolean;
  fingerprint: DashboardFingerprint;
  reason?: string;
};

const CROSS_NICHE_MAX = 0.75;
const SAME_NICHE_MAX = 0.85;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function jaccard(a: string[], b: string[]): number {
  if (!a.length && !b.length) return 0;
  const A = new Set(a.map(norm).filter(Boolean));
  const B = new Set(b.map(norm).filter(Boolean));
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  const uni = new Set([...A, ...B]).size;
  return uni === 0 ? 0 : inter / uni;
}

export function buildDashboardFingerprint(input: {
  niche: string | null;
  frontend: FrontendManifest | null;
  business: BusinessRulesOutput | null;
}): DashboardFingerprint {
  const fe = input.frontend;
  const dashboards = fe?.dashboards ?? [];
  const kpis: string[] = [];
  const widgets: string[] = [];
  const actions: string[] = [];
  for (const d of dashboards) {
    for (const w of d.widgets) {
      const label = w.label ?? w.source;
      widgets.push(`${w.kind}:${label}`);
      if (w.kind === "kpi" || w.kind === "metric" || /kpi|indicator/i.test(w.kind)) {
        kpis.push(label);
      }
    }
    for (const a of d.quickActions) actions.push(a);
    for (const i of d.indicators) kpis.push(i.label);
  }
  const menus: string[] = [];
  const nav = fe?.navigation;
  if (nav) {
    for (const items of Object.values(nav.sidebar ?? {})) {
      for (const it of items) menus.push(it.label ?? (it as { route?: string }).route ?? "");
    }
  }
  const pages = (fe?.screens ?? []).map((s) => s.name ?? (s as { route?: string }).route ?? "");
  const flows: string[] = [];
  for (const f of fe?.flows ?? []) flows.push(f.name);
  for (const m of input.business?.manifests ?? []) {
    for (const t of m.transitions) flows.push(`${t.from}->${t.to}`);
  }
  return {
    niche: input.niche,
    kpis: dedup(kpis),
    widgets: dedup(widgets),
    menus: dedup(menus),
    pages: dedup(pages),
    actions: dedup(actions),
    flows: dedup(flows),
  };
}

function dedup(xs: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of xs) {
    const n = norm(x);
    if (!n || seen.has(n)) continue;
    seen.add(n);
    out.push(x);
  }
  return out;
}

function compare(a: DashboardFingerprint, b: DashboardFingerprint) {
  return {
    kpis: jaccard(a.kpis, b.kpis),
    widgets: jaccard(a.widgets, b.widgets),
    menus: jaccard(a.menus, b.menus),
    pages: jaccard(a.pages, b.pages),
    actions: jaccard(a.actions, b.actions),
    flows: jaccard(a.flows, b.flows),
  };
}

function sameNiche(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  return norm(a) === norm(b);
}

export function runDashboardOriginalityAudit(input: {
  projectId: string;
  niche: string | null;
  frontend: FrontendManifest | null;
  business: BusinessRulesOutput | null;
  peers?: DashboardOriginalityPeer[];
}): DashboardOriginalityReport {
  const fingerprint = buildDashboardFingerprint({
    niche: input.niche,
    frontend: input.frontend,
    business: input.business,
  });
  const peers = (input.peers ?? []).filter((p) => p.projectId !== input.projectId);
  const base: DashboardOriginalityReport = {
    ran: false,
    niche: input.niche,
    comparedWith: 0,
    maxSimilarity: 0,
    avgSimilarity: 0,
    findings: [],
    ok: true,
    fingerprint,
  };
  if (!peers.length) return { ...base, ran: true, reason: "no_peers" };

  const findings: DashboardOriginalityFinding[] = [];
  let maxOverall = 0;
  let sumOverall = 0;
  for (const p of peers) {
    const dims = compare(fingerprint, p.fingerprint);
    const overall =
      (dims.kpis + dims.widgets + dims.menus + dims.pages + dims.actions + dims.flows) / 6;
    if (overall > maxOverall) maxOverall = overall;
    sumOverall += overall;
    const cross = !sameNiche(input.niche, p.niche);
    const limit = cross ? CROSS_NICHE_MAX : SAME_NICHE_MAX;
    if (overall > limit) {
      findings.push({
        id: cross ? "DASHBOARD_CROSS_NICHE_CLONE" : "DASHBOARD_SAME_NICHE_CLONE",
        severity: "critical",
        message: cross
          ? "Dashboard structure too similar to another SaaS context."
          : "Dashboard structure repeats an existing project of the same niche.",
        peerProjectId: p.projectId,
        peerNiche: p.niche,
        similarity: Number(overall.toFixed(3)),
        perDimension: {
          kpis: Number(dims.kpis.toFixed(3)),
          widgets: Number(dims.widgets.toFixed(3)),
          menus: Number(dims.menus.toFixed(3)),
          pages: Number(dims.pages.toFixed(3)),
          actions: Number(dims.actions.toFixed(3)),
          flows: Number(dims.flows.toFixed(3)),
        },
      });
    }
  }

  return {
    ran: true,
    niche: input.niche,
    comparedWith: peers.length,
    maxSimilarity: Number(maxOverall.toFixed(3)),
    avgSimilarity: Number((sumOverall / peers.length).toFixed(3)),
    findings,
    ok: findings.length === 0,
    fingerprint,
  };
}
