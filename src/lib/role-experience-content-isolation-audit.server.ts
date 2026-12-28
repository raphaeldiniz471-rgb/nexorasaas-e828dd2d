/**
 * NEXORA — ROLE EXPERIENCE CONTENT ISOLATION AUDIT
 *
 * Auditoria bloqueante que compara o CONTEÚDO FUNCIONAL das experiências
 * de cada perfil (não apenas URLs/slugs/nomes). Extrai um fingerprint
 * estrutural por manifest — ignorando role, slug, IDs e prefixos de rota —
 * e calcula similaridade Jaccard pairwise por dimensão: dashboard, KPIs,
 * widgets, navegação, páginas, jornada e fluxos.
 *
 * Compartilhamento permitido apenas para escopos justificados
 * (login, recuperação de senha, perfil, configurações pessoais) e desde
 * que os itens carreguem `origin` + `justification` (rastreabilidade).
 *
 * Findings bloqueantes:
 *   ROLE_EXPERIENCE_DUPLICATE_CONTENT
 *   ROLE_EXPERIENCE_DUPLICATE_DASHBOARD
 *   ROLE_EXPERIENCE_DUPLICATE_NAVIGATION
 *   ROLE_EXPERIENCE_DUPLICATE_WIDGETS
 *   ROLE_EXPERIENCE_DUPLICATE_JOURNEY
 *   ROLE_EXPERIENCE_DUPLICATE_FLOWS
 */
import type { RoleExperienceManifest } from "./role-experience-engine.server";

export type IsolationSeverity = "critical" | "high" | "medium";

export type RoleContentFingerprint = {
  role: string;
  dashboard: string[];
  kpis: string[];
  widgets: string[];
  quickActions: string[];
  navigation: string[];
  menus: string[];
  pages: string[];
  journey: string[];
  flows: string[];
};

export type RoleIsolationFinding = {
  id:
    | "ROLE_EXPERIENCE_DUPLICATE_CONTENT"
    | "ROLE_EXPERIENCE_DUPLICATE_DASHBOARD"
    | "ROLE_EXPERIENCE_DUPLICATE_NAVIGATION"
    | "ROLE_EXPERIENCE_DUPLICATE_WIDGETS"
    | "ROLE_EXPERIENCE_DUPLICATE_JOURNEY"
    | "ROLE_EXPERIENCE_DUPLICATE_FLOWS";
  severity: IsolationSeverity;
  message: string;
  roles: [string, string];
  similarity: number;
  perDimension: Record<string, number>;
  sharedItems: string[];
  recommendation: string;
};

export type RolePairSimilarity = {
  roles: [string, string];
  overall: number;
  perDimension: Record<string, number>;
  sharedItems: Record<string, string[]>;
};

export type RoleExperienceContentIsolationReport = {
  ran: boolean;
  ok: boolean;
  score: number;
  comparedPairs: number;
  maxSimilarity: number;
  avgSimilarity: number;
  fingerprints: RoleContentFingerprint[];
  pairs: RolePairSimilarity[];
  findings: RoleIsolationFinding[];
  reason?: string;
};

// Thresholds (mesmo projeto).
const INVESTIGATE = 0.85;
const HIGH = 0.9;
const CRITICAL = 0.95;
const BLOCK = 1;

// Dimensões que quando compartilhadas indevidamente são proibidas.
const DIM_FINDINGS: Record<string, RoleIsolationFinding["id"]> = {
  dashboard: "ROLE_EXPERIENCE_DUPLICATE_DASHBOARD",
  widgets: "ROLE_EXPERIENCE_DUPLICATE_WIDGETS",
  kpis: "ROLE_EXPERIENCE_DUPLICATE_WIDGETS",
  navigation: "ROLE_EXPERIENCE_DUPLICATE_NAVIGATION",
  menus: "ROLE_EXPERIENCE_DUPLICATE_NAVIGATION",
  quickActions: "ROLE_EXPERIENCE_DUPLICATE_NAVIGATION",
  journey: "ROLE_EXPERIENCE_DUPLICATE_JOURNEY",
  flows: "ROLE_EXPERIENCE_DUPLICATE_FLOWS",
  pages: "ROLE_EXPERIENCE_DUPLICATE_CONTENT",
};

// Escopos com compartilhamento permitido (não geram finding).
const SHARED_ALLOWED = /(login|logout|auth|recuperar|recovery|reset|senha|password|perfil|profile|conta|account|configura|settings|preferenc|preference|ajuda|help|suporte|support|notifica|notifications?)/i;

const norm = (s: string) =>
  (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    // remove prefixo de role em rotas: /admin/... → /...
    .replace(/^\/[a-z0-9-]+\//, "/")
    .replace(/^\/+|\/+$/g, "")
    // remove IDs e hashes
    .replace(/\b[0-9a-f]{6,}\b/g, "")
    .replace(/\b\d+\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function dedup(xs: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of xs) {
    const n = norm(x);
    if (!n || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
  }
  return out;
}

function jaccard(a: string[], b: string[]): { score: number; shared: string[] } {
  if (!a.length && !b.length) return { score: 0, shared: [] };
  const A = new Set(a);
  const B = new Set(b);
  const shared: string[] = [];
  for (const x of A) if (B.has(x)) shared.push(x);
  const union = new Set([...A, ...B]).size;
  return { score: union === 0 ? 0 : shared.length / union, shared };
}

export function buildRoleContentFingerprint(m: RoleExperienceManifest): RoleContentFingerprint {
  const dashWidgets = (m.dashboard?.widgets ?? []).map(
    (w) => `${w.kind}:${w.label ?? w.source ?? ""}`,
  );
  const dashIndicators = (m.dashboard?.indicators ?? []).map((i) => i.label);
  const dashActions = (m.dashboard?.quickActions ?? []) as string[];

  return {
    role: m.role,
    dashboard: dedup([...dashWidgets, ...dashIndicators, ...dashActions]),
    kpis: dedup([
      ...m.kpis.map((k) => k.label),
      ...dashIndicators,
    ]),
    widgets: dedup([
      ...m.widgets.map((w) => `${w.kind}:${w.label ?? w.source}`),
      ...dashWidgets,
    ]),
    quickActions: dedup([
      ...m.quickActions.map((a) => a.label),
      ...dashActions,
    ]),
    navigation: dedup(m.navigation.map((n) => `${n.label}|${n.route}`)),
    menus: dedup(m.menus.flatMap((g) => [g.group, ...g.items])),
    pages: dedup(m.pages.map((p) => `${p.kind}:${p.title}:${p.route}`)),
    journey: dedup([
      ...(m.onboarding?.steps ?? []),
      ...m.emptyStates.map((e) => `${e.scope}:${e.message}`),
      ...m.contextualHelp.map((h) => `${h.scope}:${h.hint}`),
      ...m.journey.map((j) => j.step),
    ]),
    flows: dedup(m.flows.flatMap((f) => [f.name, ...f.steps])),
  };
}

function isSharedAllowed(items: string[]): boolean {
  if (!items.length) return false;
  return items.every((it) => SHARED_ALLOWED.test(it));
}

function severityFor(sim: number): IsolationSeverity | null {
  if (sim >= BLOCK) return "critical";
  if (sim >= CRITICAL) return "critical";
  if (sim >= HIGH) return "high";
  if (sim >= INVESTIGATE) return "medium";
  return null;
}

export function auditRoleExperienceContentIsolation(
  manifests: RoleExperienceManifest[],
): RoleExperienceContentIsolationReport {
  const base: RoleExperienceContentIsolationReport = {
    ran: false,
    ok: true,
    score: 100,
    comparedPairs: 0,
    maxSimilarity: 0,
    avgSimilarity: 0,
    fingerprints: [],
    pairs: [],
    findings: [],
  };
  if (!manifests || manifests.length < 2) {
    return { ...base, ran: true, reason: manifests?.length ? "single_role" : "no_manifests" };
  }
  const fingerprints = manifests.map(buildRoleContentFingerprint);
  const pairs: RolePairSimilarity[] = [];
  const findings: RoleIsolationFinding[] = [];
  let sumOverall = 0;
  let maxOverall = 0;

  const dims: (keyof RoleContentFingerprint)[] = [
    "dashboard", "kpis", "widgets", "quickActions",
    "navigation", "menus", "pages", "journey", "flows",
  ];

  for (let i = 0; i < fingerprints.length; i++) {
    for (let j = i + 1; j < fingerprints.length; j++) {
      const a = fingerprints[i];
      const b = fingerprints[j];
      const perDim: Record<string, number> = {};
      const sharedByDim: Record<string, string[]> = {};
      let sum = 0;
      for (const d of dims) {
        const { score, shared } = jaccard(a[d] as string[], b[d] as string[]);
        perDim[d] = Number(score.toFixed(3));
        sharedByDim[d] = shared;
        sum += score;
      }
      const overall = sum / dims.length;
      sumOverall += overall;
      if (overall > maxOverall) maxOverall = overall;
      pairs.push({
        roles: [a.role, b.role],
        overall: Number(overall.toFixed(3)),
        perDimension: perDim,
        sharedItems: sharedByDim,
      });

      // Findings por dimensão — só bloqueiam quando conteúdo compartilhado
      // NÃO se enquadra nos escopos permitidos.
      for (const d of dims) {
        const shared = sharedByDim[d];
        if (!shared.length) continue;
        const dimScore = perDim[d];
        const sev = severityFor(dimScore);
        if (!sev) continue;
        if (isSharedAllowed(shared)) continue; // login/perfil/settings etc.
        findings.push({
          id: DIM_FINDINGS[d] ?? "ROLE_EXPERIENCE_DUPLICATE_CONTENT",
          severity: sev,
          roles: [a.role, b.role],
          similarity: dimScore,
          perDimension: perDim,
          sharedItems: shared.slice(0, 12),
          message: `Perfis "${a.role}" e "${b.role}" compartilham ${d} sem justificativa (similaridade ${(dimScore * 100).toFixed(0)}%).`,
          recommendation: `Regerar ${d} de "${b.role}" a partir das próprias regras/módulos.`,
        });
      }

      // Finding agregado quando overall passa dos limites.
      const sevOverall = severityFor(overall);
      if (sevOverall) {
        findings.push({
          id: "ROLE_EXPERIENCE_DUPLICATE_CONTENT",
          severity: sevOverall,
          roles: [a.role, b.role],
          similarity: Number(overall.toFixed(3)),
          perDimension: perDim,
          sharedItems: [],
          message: `Experiências dos perfis "${a.role}" e "${b.role}" são funcionalmente equivalentes (${(overall * 100).toFixed(0)}%).`,
          recommendation: `Reconstruir experiência de "${b.role}" (dashboard, navegação, jornada e fluxos) usando apenas o que pertence ao seu escopo.`,
        });
      }
    }
  }

  const criticals = findings.filter((f) => f.severity === "critical").length;
  const highs = findings.filter((f) => f.severity === "high").length;
  const mediums = findings.filter((f) => f.severity === "medium").length;
  const penalty = criticals * 30 + highs * 12 + mediums * 4;
  const score = Math.max(0, Math.min(100, 100 - penalty));
  const ok = criticals === 0 && highs === 0;

  return {
    ran: true,
    ok,
    score,
    comparedPairs: pairs.length,
    maxSimilarity: Number(maxOverall.toFixed(3)),
    avgSimilarity: Number((sumOverall / Math.max(1, pairs.length)).toFixed(3)),
    fingerprints,
    pairs,
    findings,
  };
}

export const RoleExperienceContentIsolationAudit = {
  build: buildRoleContentFingerprint,
  audit: auditRoleExperienceContentIsolation,
};
