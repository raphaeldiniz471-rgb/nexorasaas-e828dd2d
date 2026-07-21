/**
 * NEXORA — Auditoria de Originalidade.
 *
 * Compara a arquitetura de um projeto novo contra projetos anteriores do
 * MESMO nicho para garantir que a Nexora não produza SaaS estruturalmente
 * idênticos. Similaridade alta → gera lista de elementos a reconstruir.
 *
 * Server-only. Não bloqueia se o admin client não estiver disponível.
 */
import type { ProjectArchitecture } from "./project-architect-brain.server";

export type OriginalityReport = {
  ran: boolean;
  reason?: string;
  niche: string | null;
  comparedWith: number;
  maxSimilarity: number; // 0..1
  avgSimilarity: number;
  rebuildTargets: Array<"landing" | "dashboard" | "menu" | "entities" | "branding">;
  perDimension: Record<string, number>;
};

function jaccard(a: string[], b: string[]): number {
  if (!a.length && !b.length) return 0;
  const A = new Set(a.map((x) => x.toLowerCase().trim()));
  const B = new Set(b.map((x) => x.toLowerCase().trim()));
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  const uni = new Set([...A, ...B]).size;
  return uni === 0 ? 0 : inter / uni;
}

type CompactArch = {
  modules: string[];
  roles: string[];
  entities: string[];
  dashboardLayouts: string[];
  landingSections: string[];
  branding: string[];
};

function compact(a: ProjectArchitecture): CompactArch {
  return {
    modules: a.modules,
    roles: a.roles,
    entities: a.entities.map((e) => e.name),
    dashboardLayouts: a.dashboards.map((d) => `${d.role}:${d.layout}`),
    landingSections: a.landing.sections.map((s) => s.kind),
    branding: [a.branding.palette ?? "", a.branding.typography ?? "", ...a.branding.styles].filter(Boolean),
  };
}

function compareCompact(a: CompactArch, b: CompactArch) {
  return {
    modules: jaccard(a.modules, b.modules),
    entities: jaccard(a.entities, b.entities),
    dashboards: jaccard(a.dashboardLayouts, b.dashboardLayouts),
    landing: jaccard(a.landingSections, b.landingSections),
    branding: jaccard(a.branding, b.branding),
  };
}

type AdminClient = {
  from: (t: string) => {
    select: (c?: string) => {
      eq: (c: string, v: unknown) => {
        neq: (c: string, v: unknown) => {
          limit: (n: number) => Promise<{ data: unknown; error: unknown }>;
        };
      };
    };
  };
};

export async function runOriginalityAudit(input: {
  admin?: AdminClient | null;
  projectId: string;
  niche: string | null;
  architecture: ProjectArchitecture;
}): Promise<OriginalityReport> {
  const base: OriginalityReport = {
    ran: false,
    niche: input.niche,
    comparedWith: 0,
    maxSimilarity: 0,
    avgSimilarity: 0,
    rebuildTargets: [],
    perDimension: {},
  };
  if (!input.admin || !input.niche) {
    return { ...base, reason: !input.admin ? "no_admin" : "no_niche" };
  }
  try {
    const q = await input.admin
      .from("system_specs")
      .select("id, spec")
      .eq("niche", input.niche)
      .neq("id", input.projectId)
      .limit(12);
    const rows = ((q.data ?? []) as Array<{ id: string; spec: unknown }>) || [];
    if (!rows.length) return { ...base, ran: true, reason: "no_peers" };

    const me = compact(input.architecture);
    const sims: Array<ReturnType<typeof compareCompact>> = [];
    for (const r of rows) {
      const arch = (r.spec as { architecture?: ProjectArchitecture } | null)?.architecture;
      if (!arch || !arch.modules) continue;
      sims.push(compareCompact(me, compact(arch)));
    }
    if (!sims.length) return { ...base, ran: true, reason: "no_arch_peers" };

    const per: Record<string, number> = { modules: 0, entities: 0, dashboards: 0, landing: 0, branding: 0 };
    let maxOverall = 0;
    let sumOverall = 0;
    for (const s of sims) {
      per.modules = Math.max(per.modules, s.modules);
      per.entities = Math.max(per.entities, s.entities);
      per.dashboards = Math.max(per.dashboards, s.dashboards);
      per.landing = Math.max(per.landing, s.landing);
      per.branding = Math.max(per.branding, s.branding);
      const overall = (s.modules + s.entities + s.dashboards + s.landing + s.branding) / 5;
      if (overall > maxOverall) maxOverall = overall;
      sumOverall += overall;
    }
    const rebuild: OriginalityReport["rebuildTargets"] = [];
    if (per.landing > 0.7) rebuild.push("landing");
    if (per.dashboards > 0.7) rebuild.push("dashboard");
    if (per.modules > 0.85) rebuild.push("menu");
    if (per.entities > 0.85) rebuild.push("entities");
    if (per.branding > 0.75) rebuild.push("branding");
    return {
      ran: true,
      niche: input.niche,
      comparedWith: sims.length,
      maxSimilarity: Number(maxOverall.toFixed(3)),
      avgSimilarity: Number((sumOverall / sims.length).toFixed(3)),
      rebuildTargets: rebuild,
      perDimension: per,
    };
  } catch (e) {
    return { ...base, reason: `error:${(e as Error).message}` };
  }
}
