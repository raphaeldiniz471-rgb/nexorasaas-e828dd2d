import { buildAll } from "./matrix";

const jac = (a: string[], b: string[]) => {
  const A = new Set(a), B = new Set(b);
  if (!A.size && !B.size) return 0;
  const i = [...A].filter((x) => B.has(x)).length;
  return i / new Set([...a, ...b]).size;
};
const words = (arr: (string | undefined)[]) =>
  arr.filter(Boolean).join(" ").toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3);

// Elementos obrigatórios de qualquer SaaS — desconsiderados na similaridade estrutural
const CANON = new Set(["hero", "footer", "cta", "auth-split", "page-header", "pricing", "faq"]);

const projects = buildAll().map(({ id, niche, out }) => {
  const spec: any = out.spec;
  const pages: any[] = spec.pages ?? [];
  const page = (f: (p: any) => boolean) => pages.find(f);
  const land = page((p: any) => p.type === "landing" || p.slug === "/" || p.slug === "home");
  const dash = page((p: any) => (p.type || "").toLowerCase() === "dashboard");
  const secs = (p: any) => (p?.sections ?? []) as any[];
  const kinds = (p: any) => secs(p).map((s) => s.kind);
  const arch = secs(land)[0]?.props?.arch ?? {};
  return {
    id, niche,
    landing: kinds(land),
    landingStruct: kinds(land).filter((k: string) => !CANON.has(k)),
    dashboard: kinds(dash),
    components: pages.flatMap((p) => kinds(p)).filter((k: string) => !CANON.has(k)),
    nav: (spec.navigation ?? []).map((n: any) => (n.label || n.route || "").toLowerCase()),
    features: (spec.modules ?? []).map((m: any) => (m.label || m.name || "").toLowerCase()),
    flows: pages.map((p: any) => `${p.type}:${kinds(p).length}`),
    visual: Object.entries(arch).map(([k, v]) => `${k}=${v}`),
    copy: words(secs(land).flatMap((s) => [s.title, s.props?.subtitle, ...(s.props?.items ?? [])])),
    architecture: pages.map((p: any) => `${p.type}`),
    experience: [...kinds(dash), ...(spec.navigation ?? []).map((n: any) => n.label)],
    kpis: secs(dash).find((s) => s.kind === "kpi-grid")?.props?.items ?? [],
    heroTitle: secs(land)[0]?.title,
  };
});

const DIMS = ["landingStruct", "dashboard", "components", "nav", "features", "flows", "visual", "copy", "architecture", "experience"] as const;
const sums: Record<string, number[]> = Object.fromEntries(DIMS.map((d) => [d, []]));
const worst: Record<string, { v: number; p: string }> = {};
let sameNiche: number[] = [];
const pairScores: Array<{ p: string; v: number }> = [];

for (let i = 0; i < projects.length; i++)
  for (let j = i + 1; j < projects.length; j++) {
    const a = projects[i], b = projects[j];
    let agg = 0;
    for (const d of DIMS) {
      const v = jac((a as any)[d], (b as any)[d]);
      sums[d].push(v);
      if (!worst[d] || v > worst[d].v) worst[d] = { v, p: `${a.id}×${b.id}` };
      agg += v;
    }
    agg /= DIMS.length;
    pairScores.push({ p: `${a.id}×${b.id}`, v: agg });
    if (a.niche === b.niche) sameNiche.push(agg);
  }

const avg = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
console.log(`Projetos: ${projects.length} | Pares: ${pairScores.length}`);
console.log("\nDIMENSÃO            MÉDIA   MAX    (pior par)");
for (const d of DIMS)
  console.log(`${d.padEnd(18)} ${avg(sums[d]).toFixed(3)}   ${worst[d].v.toFixed(3)}  ${worst[d].p}`);
console.log(`\nMédia agregada geral: ${avg(pairScores.map((p) => p.v)).toFixed(3)}`);
console.log(`Média agregada mesmo nicho: ${avg(sameNiche).toFixed(3)}`);
console.log("\nTOP 8 pares mais parecidos:");
pairScores.sort((a, b) => b.v - a.v).slice(0, 8).forEach((p) => console.log(`  ${p.p}  ${p.v.toFixed(3)}`));
console.log("\nHEROES:");
projects.forEach((p) => console.log(`  ${p.id.padEnd(7)} ${String(p.heroTitle).slice(0, 70)}`));
console.log("\nDASH KINDS:");
projects.forEach((p) => console.log(`  ${p.id.padEnd(7)} ${p.dashboard.join(",")}`));
console.log("\nLANDING KINDS:");
projects.forEach((p) => console.log(`  ${p.id.padEnd(7)} ${p.landing.join(",")}`));
console.log("\nVISUAL TOKENS:");
projects.forEach((p) => console.log(`  ${p.id.padEnd(7)} ${p.visual.join(" ")}`));
