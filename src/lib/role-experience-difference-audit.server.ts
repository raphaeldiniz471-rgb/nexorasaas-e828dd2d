/**
 * NEXORA — ROLE EXPERIENCE DIFFERENCE AUDIT.
 *
 * Relatório de diferenças (não bloqueante por si só) que documenta, para
 * CADA perfil: módulos, menus, KPIs, widgets, quick actions, permissões,
 * dashboard e páginas — e calcula a similaridade par-a-par por dimensão,
 * apontando exatamente QUAL item está sendo compartilhado indevidamente.
 *
 * Complementa `role-experience-content-isolation-audit.server.ts`
 * (que é o gate bloqueante) com evidências acionáveis.
 */
import type { RoleExperienceManifest } from "./role-experience-engine.server";
import type { RoleModuleAccessMap } from "./role-module-authority.server";

export type RoleInventory = {
  role: string;
  authority?: string;
  modules: string[];
  permissions: Record<string, string[]>;
  menus: string[];
  navigation: string[];
  kpis: string[];
  widgets: string[];
  quickActions: string[];
  dashboard: string[];
  pages: string[];
};

export type RoleDiffPair = {
  roles: [string, string];
  overall: number;
  perDimension: Record<string, number>;
  /** Itens idênticos por dimensão — evidência do compartilhamento. */
  offenders: Record<string, string[]>;
};

export type RoleExperienceDifferenceReport = {
  ran: boolean;
  ok: boolean;
  inventories: RoleInventory[];
  pairs: RoleDiffPair[];
  maxSimilarity: number;
  worstPair: [string, string] | null;
  criticalOffenders: Array<{ dimension: string; item: string; roles: string[] }>;
};

const DIMENSIONS = [
  "modules",
  "menus",
  "navigation",
  "kpis",
  "widgets",
  "quickActions",
  "dashboard",
  "pages",
] as const;

const norm = (s: string) =>
  (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/^\/[a-z0-9-]+\//, "/").replace(/[^a-z0-9]+/g, " ").trim();

const uniq = (xs: string[]) => Array.from(new Set(xs.map(norm).filter(Boolean)));

function jaccard(a: string[], b: string[]) {
  const A = new Set(a);
  const B = new Set(b);
  if (!A.size && !B.size) return { score: 0, shared: [] as string[] };
  const shared = [...A].filter((x) => B.has(x));
  const union = new Set([...A, ...B]).size;
  return { score: union ? shared.length / union : 0, shared };
}

export function buildRoleInventory(
  m: RoleExperienceManifest,
  access?: RoleModuleAccessMap,
): RoleInventory {
  const acc = access?.byRole?.[m.role];
  const permissions: Record<string, string[]> = {};
  for (const g of acc?.grants ?? []) permissions[g.module] = g.permissions.slice();
  return {
    role: m.role,
    authority: acc?.authority,
    modules: uniq(acc ? acc.grants.map((g) => g.module) : m.menus.map((g) => g.group)),
    permissions,
    menus: uniq(m.menus.flatMap((g) => [g.group, ...g.items])),
    navigation: uniq(m.navigation.map((n) => `${n.label}|${n.route}`)),
    kpis: uniq(m.kpis.map((k) => k.label)),
    widgets: uniq(m.widgets.map((w) => `${w.kind}:${w.label ?? w.source}`)),
    quickActions: uniq(m.quickActions.map((q) => q.label)),
    dashboard: uniq([
      m.dashboard.layout,
      ...(m.dashboard.widgets ?? []).map((w) => `${w.kind}:${w.label ?? w.source ?? ""}`),
      ...(m.dashboard.indicators ?? []).map((i) => i.label),
      ...((m.dashboard.quickActions ?? []) as string[]),
    ]),
    pages: uniq(m.pages.map((p) => `${p.kind}:${p.title}`)),
  };
}

export function auditRoleExperienceDifferences(
  manifests: RoleExperienceManifest[],
  access?: RoleModuleAccessMap,
): RoleExperienceDifferenceReport {
  const inventories = manifests.map((m) => buildRoleInventory(m, access));
  if (inventories.length < 2) {
    return { ran: true, ok: true, inventories, pairs: [], maxSimilarity: 0, worstPair: null, criticalOffenders: [] };
  }

  const pairs: RoleDiffPair[] = [];
  const offenderIndex = new Map<string, Set<string>>();

  for (let i = 0; i < inventories.length; i++) {
    for (let j = i + 1; j < inventories.length; j++) {
      const a = inventories[i];
      const b = inventories[j];
      const perDimension: Record<string, number> = {};
      const offenders: Record<string, string[]> = {};
      let sum = 0;
      for (const d of DIMENSIONS) {
        const { score, shared } = jaccard(a[d] as string[], b[d] as string[]);
        perDimension[d] = Number(score.toFixed(3));
        if (score >= 0.85 && shared.length) {
          offenders[d] = shared;
          for (const item of shared) {
            const key = `${d}::${item}`;
            if (!offenderIndex.has(key)) offenderIndex.set(key, new Set());
            offenderIndex.get(key)!.add(a.role);
            offenderIndex.get(key)!.add(b.role);
          }
        }
        sum += score;
      }
      pairs.push({
        roles: [a.role, b.role],
        overall: Number((sum / DIMENSIONS.length).toFixed(3)),
        perDimension,
        offenders,
      });
    }
  }

  const maxSimilarity = pairs.reduce((mx, p) => Math.max(mx, p.overall), 0);
  const worst = pairs.reduce<RoleDiffPair | null>((w, p) => (!w || p.overall > w.overall ? p : w), null);
  const criticalOffenders = Array.from(offenderIndex.entries()).map(([key, roles]) => {
    const [dimension, item] = key.split("::");
    return { dimension, item, roles: Array.from(roles) };
  });

  return {
    ran: true,
    ok: maxSimilarity < 0.85,
    inventories,
    pairs,
    maxSimilarity,
    worstPair: worst ? worst.roles : null,
    criticalOffenders,
  };
}
