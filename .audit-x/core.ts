/* AUDITORIA INDEPENDENTE — build + 12 métricas + análise por estágio. */
import { buildMasterDocumentFromAnswers, type MasterAnswers } from "../src/lib/master-document.server";
import { buildArchitectureFromMaster } from "../src/lib/project-architect-brain.server";
import { buildFeatureModules } from "../src/lib/feature-engine.server";
import { buildBusinessManifests } from "../src/lib/business-rules-engine.server";
import { buildFrontendManifest } from "../src/lib/frontend-engine.server";
import { composeUI } from "../src/lib/ui-composer.server";
import { detectNiche } from "../src/lib/niche-library.server";

export type Built = ReturnType<typeof build>;

export function build(a: MasterAnswers, projectId: string) {
  const md = buildMasterDocumentFromAnswers(a);
  const seed = projectId.split("").reduce((acc, c) => (acc * 31 + c.charCodeAt(0)) >>> 0, 7);
  const arch = buildArchitectureFromMaster(md, seed);
  const features = buildFeatureModules(md, arch);
  const business = buildBusinessManifests(md, arch, features);
  const frontend = buildFrontendManifest(md, arch, features, business, null);
  const entities = (arch as any).entities.map((e: any) => ({
    name: e.name ?? e, label: e.label ?? e.name ?? e,
    fields: e.fields ?? [{ name: "nome", type: "string" }], relations: [],
  }));
  const pages = [
    { slug: "/", title: (md as any).identity.name!, type: "landing", sections: [] },
    { slug: "login", title: "Entrar", type: "auth", sections: [] },
    { slug: "cadastro", title: "Criar conta", type: "auth", sections: [] },
    { slug: "dashboard", title: "Dashboard", type: "dashboard", sections: [] },
    ...(arch as any).modules.map((m: string) => ({
      slug: m.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      title: m, type: "crud", sections: [],
    })),
  ];
  const spec: any = {
    projectId, systemType: "saas",
    intention: { goal: (md as any).identity.goal, audience: (md as any).identity.audience, business: (md as any).identity.business, summary: (md as any).identity.description, niche: (md as any).identity.niche },
    entities, states: [], flows: [], seed: [], roles: (arch as any).roles,
    permissions: [], modules: (arch as any).modules.map((name: string) => ({ name, entities: [], routes: [] })),
    pages: [], routes: [], components: [], navigation: [], integrations: [],
    masterDocument: md, architecture: arch, featureModules: features, businessRules: business, frontend,
    blueprint: { pages },
  };
  const pack = detectNiche(`${(md as any).identity.description} ${(md as any).identity.audience}`) ?? undefined;
  const out = composeUI(spec, "saas", pack as any, projectId) as any;
  return { md, arch, features, business, frontend, spec: out };
}

/* ---------------- métricas ---------------- */
export const jaccard = (a: string[], b: string[]) => {
  const A = new Set(a), B = new Set(b);
  if (!A.size && !B.size) return 0;
  let i = 0; for (const x of A) if (B.has(x)) i++;
  return i / new Set([...A, ...B]).size;
};
export const cosine = (a: string[], b: string[]) => {
  const cnt = (arr: string[]) => arr.reduce<Record<string, number>>((m, w) => ((m[w] = (m[w] ?? 0) + 1), m), {});
  const A = cnt(a), B = cnt(b);
  let dot = 0, na = 0, nb = 0;
  for (const k in A) { na += A[k] ** 2; if (B[k]) dot += A[k] * B[k]; }
  for (const k in B) nb += B[k] ** 2;
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
};
/** similaridade de sequência = 1 - (levenshtein normalizada) sobre sequência de kinds */
export const seqSim = (a: string[], b: string[]) => {
  const n = a.length, m = b.length;
  if (!n && !m) return 1;
  const d = Array.from({ length: n + 1 }, (_, i) => [i, ...Array(m).fill(0)]);
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - d[n][m] / Math.max(n, m);
};
export const words = (arr: (string | undefined)[]) =>
  arr.filter(Boolean).join(" ").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3);
