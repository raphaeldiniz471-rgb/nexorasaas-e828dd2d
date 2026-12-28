/* FASE 2+3 — gera 42 projetos e mede 12 similaridades independentes. */
import { PROJECTS } from "./projects";
import { build, jaccard, cosine, seqSim, words } from "./core";

export type Feat = ReturnType<typeof features>;

export function features(id: string, niche: string, b: ReturnType<typeof build>) {
  const spec: any = b.spec;
  const pages: any[] = spec.pages ?? [];
  const kinds = (p: any) => ((p?.sections ?? []) as any[]).map((s) => s.kind as string);
  const secs = (p: any) => ((p?.sections ?? []) as any[]);
  const land = pages.find((p) => p.type === "landing" || p.slug === "/" || p.slug === "home");
  const dash = pages.find((p) => (p.type || "").toLowerCase() === "dashboard");
  const arch = secs(land)[0]?.props?.arch ?? {};
  return {
    id, niche,
    landingSeq: kinds(land),                                        // ordem exata (estrutural)
    landingSet: kinds(land),                                        // conjunto (jaccard)
    dashboard: kinds(dash),
    components: pages.flatMap(kinds),
    componentVariants: pages.flatMap((p) => secs(p).map((s: any) => `${s.kind}:${s.props?.component ?? "-"}`)),
    layout: pages.flatMap((p) => secs(p).map((s: any) => `${p.type}/${s.props?.zone ?? "-"}/${s.kind}`)),
    nav: (spec.navigation ?? []).map((n: any) => String(n.label || n.route || "").toLowerCase()),
    pagesDim: pages.map((p: any) => `${p.type}:${p.slug}`),
    flows: pages.map((p: any) => `${p.type}:${kinds(p).length}`),
    functionality: (spec.modules ?? []).map((m: any) => String(m.label || m.name || "").toLowerCase()),
    visual: Object.entries(arch).map(([k, v]) => `${k}=${v}`),
    copy: words(secs(land).flatMap((s: any) => [s.title, s.props?.subtitle, ...(s.props?.items ?? [])])),
    architecture: pages.map((p: any) => String(p.type)),
    ux: [...kinds(dash), ...(spec.navigation ?? []).map((n: any) => String(n.label))],
    // estágios internos (Fase 5)
    stageMD: words([(b.md as any).identity?.description, (b.md as any).identity?.goal, (b.md as any).identity?.problem]),
    stageArchEntities: ((b.arch as any).entities ?? []).map((e: any) => String(e.name ?? e).toLowerCase()),
    stageArchModules: ((b.arch as any).modules ?? []).map((m: any) => String(m).toLowerCase()),
    stageFeatures: ((b.features as any)?.modules ?? (b.features as any) ?? []).map?.((f: any) => String(f.name ?? f.key ?? f).toLowerCase()) ?? [],
    stageFrontendWidgets: (((b.frontend as any)?.dashboard?.widgets) ?? []).map((w: any) => String(w.kind ?? w.type ?? w.title).toLowerCase()),
    heroTitle: secs(land)[0]?.title as string,
  };
}

export const DIMS: Array<{ name: string; key: keyof Feat; fn: (a: any, b: any) => number; how: string }> = [
  { name: "1 jaccard(componentes)", key: "components", fn: jaccard, how: "|A∩B|/|A∪B| sobre o conjunto de section.kind de TODAS as páginas" },
  { name: "2 estrutural(landing seq)", key: "landingSeq", fn: seqSim, how: "1 - levenshtein normalizada sobre a SEQUÊNCIA de kinds da landing" },
  { name: "3 visual(tokens arch)", key: "visual", fn: jaccard, how: "jaccard sobre pares chave=valor dos design tokens (props.arch)" },
  { name: "4 componentes(variante)", key: "componentVariants", fn: jaccard, how: "jaccard sobre kind:props.component (variante de render)" },
  { name: "5 fluxo(páginas x nº secs)", key: "flows", fn: jaccard, how: "jaccard sobre tipo-de-página:quantidade-de-seções" },
  { name: "6 navegação", key: "nav", fn: jaccard, how: "jaccard sobre labels/rotas de spec.navigation" },
  { name: "7 layout(zona)", key: "layout", fn: jaccard, how: "jaccard sobre tipoPágina/zona/kind de cada seção" },
  { name: "8 páginas", key: "pagesDim", fn: jaccard, how: "jaccard sobre tipo:slug das páginas" },
  { name: "9 funcionalidades", key: "functionality", fn: jaccard, how: "jaccard sobre nomes de módulos do spec" },
  { name: "10 copy(cosseno)", key: "copy", fn: cosine, how: "cosseno de bag-of-words (>3 letras) de títulos/subtítulos/itens da landing" },
  { name: "11 arquitetura(tipos)", key: "architecture", fn: jaccard, how: "jaccard sobre a lista de page.type" },
  { name: "12 ux", key: "ux", fn: jaccard, how: "jaccard sobre widgets do dashboard + labels de navegação" },
];

export const STAGES: Array<{ name: string; key: keyof Feat; fn: (a: any, b: any) => number }> = [
  { name: "S1 Documento Mestre (texto)", key: "stageMD", fn: cosine },
  { name: "S2 Architecture: entidades", key: "stageArchEntities", fn: jaccard },
  { name: "S3 Architecture: módulos", key: "stageArchModules", fn: jaccard },
  { name: "S4 Feature Engine", key: "stageFeatures", fn: jaccard },
  { name: "S5 Frontend Manifest (widgets)", key: "stageFrontendWidgets", fn: jaccard },
  { name: "S6 UI Composer: landing (seq)", key: "landingSeq", fn: seqSim },
  { name: "S7 UI Composer: dashboard", key: "dashboard", fn: jaccard },
];

export function buildAll() {
  return PROJECTS.map((p) => features(p.id, p.niche, build(p.a, p.id)));
}

export function report(fs: Feat[], label: string) {
  const avg = (x: number[]) => (x.length ? x.reduce((s, v) => s + v, 0) / x.length : 0);
  const sd = (x: number[]) => { const m = avg(x); return Math.sqrt(avg(x.map((v) => (v - m) ** 2))); };
  const out: Record<string, { avg: number; max: number; sd: number; worst: string; n: number }> = {};
  const all = [...DIMS, ...STAGES];
  for (const d of all) {
    const vals: number[] = []; let worst = { v: -1, p: "" };
    for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
      const v = d.fn((fs[i] as any)[d.key], (fs[j] as any)[d.key]);
      vals.push(v);
      if (v > worst.v) worst = { v, p: `${fs[i].id}×${fs[j].id}` };
    }
    out[d.name] = { avg: avg(vals), max: worst.v, sd: sd(vals), worst: worst.p, n: vals.length };
  }
  console.log(`\n===== ${label} =====`);
  console.log(`projetos=${fs.length} pares=${(fs.length * (fs.length - 1)) / 2}`);
  for (const k of Object.keys(out))
    console.log(`${k.padEnd(32)} média=${out[k].avg.toFixed(3)} dp=${out[k].sd.toFixed(3)} max=${out[k].max.toFixed(3)} (${out[k].worst})`);
  return out;
}

if (import.meta.main) {
  const fs = buildAll();
  report(fs, "EXPERIMENTO A — pipeline original (42 projetos)");
  console.log("\nHEROES:"); fs.forEach((f) => console.log(` ${f.id.padEnd(7)} ${String(f.heroTitle).slice(0, 80)}`));
  console.log("\nLANDING SEQ:"); fs.forEach((f) => console.log(` ${f.id.padEnd(7)} ${f.landingSeq.join(",")}`));
  console.log("\nDASHBOARD:"); fs.forEach((f) => console.log(` ${f.id.padEnd(7)} ${f.dashboard.join(",")}`));
  console.log("\nNAV:"); fs.forEach((f) => console.log(` ${f.id.padEnd(7)} ${f.nav.join(",")}`));
}
