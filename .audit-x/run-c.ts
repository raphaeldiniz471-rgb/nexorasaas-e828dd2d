/* FASE 6/7 — refutação, robustez e intervalo de confiança. */
import { PROJECTS } from "./projects";
import { build, jaccard, cosine, seqSim, words } from "./core";
import { features } from "./run-a";

const avg = (x: number[]) => (x.length ? x.reduce((s, v) => s + v, 0) / x.length : 0);
function pairs<T>(fs: T[], f: (a: T, b: T) => number) {
  const v: number[] = [];
  for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) v.push(f(fs[i], fs[j]));
  return v;
}
const KEY = (fs: any[]) => ({
  componentes: avg(pairs(fs, (a, b) => jaccard(a.components, b.components))),
  landingSeq: avg(pairs(fs, (a, b) => seqSim(a.landingSeq, b.landingSeq))),
  copy: avg(pairs(fs, (a, b) => cosine(a.copy, b.copy))),
  pageTypes: avg(pairs(fs, (a, b) => jaccard(a.architecture, b.architecture))),
  dashboard: avg(pairs(fs, (a, b) => jaccard(a.dashboard, b.dashboard))),
  layout: avg(pairs(fs, (a, b) => jaccard(a.layout, b.layout))),
});
const show = (n: string, k: ReturnType<typeof KEY>) =>
  console.log(`${n.padEnd(46)} comp=${k.componentes.toFixed(3)} landSeq=${k.landingSeq.toFixed(3)} copy=${k.copy.toFixed(3)} pageTypes=${k.pageTypes.toFixed(3)} dash=${k.dashboard.toFixed(3)} layout=${k.layout.toFixed(3)}`);

console.log("\n===== FASE 6 — TENTATIVAS DE REFUTAÇÃO =====");

// R0 determinismo (controle): mesmo input, mesmo seed, duas execuções
const d1 = features("x", "x", build(PROJECTS[0].a, "aca-a"));
const d2 = features("x", "x", build(PROJECTS[0].a, "aca-a"));
show("R0 determinismo (esperado ~1.000)", KEY([d1, d2]));

// R1 baseline
const base = PROJECTS.map((p) => features(p.id, p.niche, build(p.a, p.id)));
show("R1 baseline (42 projetos)", KEY(base));

// R2 seeds permutados (projectId de outro projeto)
const rot = PROJECTS.map((p, i) => features(p.id, p.niche, build(p.a, PROJECTS[(i + 17) % PROJECTS.length].id)));
show("R2 seeds permutados", KEY(rot));

// R3 seeds aleatórios longos
const rnd = PROJECTS.map((p, i) => features(p.id, p.niche, build(p.a, `zz-${(i * 7919) % 10007}-${p.name ?? ""}`)));
show("R3 seeds aleatórios", KEY(rnd));

// R4 subconjunto sem repetir nicho (1 projeto por nicho)
const oneEach = ["aca-a", "cli-b", "res-c", "crm-a", "erp-b", "hot-c", "pet-a", "imo-b", "mkt-c", "esc-a", "vet-b", "adv-c", "fin-a", "ia-b"];
show("R4 1 projeto por nicho (14)", KEY(base.filter((f) => oneEach.includes(f.id))));

// R5 só pares de nichos DIFERENTES
const diff: any[] = [];
{
  const v: number[] = [];
  const c: number[] = []; const cs: number[] = []; const pt: number[] = []; const dh: number[] = []; const ly: number[] = [];
  for (let i = 0; i < base.length; i++) for (let j = i + 1; j < base.length; j++) {
    if (base[i].niche === base[j].niche) continue;
    c.push(jaccard(base[i].components, base[j].components));
    v.push(seqSim(base[i].landingSeq, base[j].landingSeq));
    cs.push(cosine(base[i].copy, base[j].copy));
    pt.push(jaccard(base[i].architecture, base[j].architecture));
    dh.push(jaccard(base[i].dashboard, base[j].dashboard));
    ly.push(jaccard(base[i].layout, base[j].layout));
  }
  console.log(`${"R5 só nichos diferentes".padEnd(46)} comp=${avg(c).toFixed(3)} landSeq=${avg(v).toFixed(3)} copy=${avg(cs).toFixed(3)} pageTypes=${avg(pt).toFixed(3)} dash=${avg(dh).toFixed(3)} layout=${avg(ly).toFixed(3)} (n=${c.length})`);
  void diff;
}

// R6 respostas MÍNIMAS (poucos módulos) — testa se a similaridade vem de respostas ricas
const minimal = PROJECTS.map((p) => {
  const a: any = { ...p.a, modules: (p.a as any).modules.slice(0, 2) };
  return features(p.id, p.niche, build(a, p.id));
});
show("R6 respostas com só 2 módulos", KEY(minimal));

// R7 respostas MÁXIMAS (10 módulos únicos por projeto)
const maximal = PROJECTS.map((p, i) => {
  const a: any = { ...p.a, modules: [...(p.a as any).modules, ...Array.from({ length: 6 }, (_, k) => `Módulo exclusivo ${i}-${k}`)] };
  return features(p.id, p.niche, build(a, p.id));
});
show("R7 respostas com 10+ módulos exclusivos", KEY(maximal));

// R8 contrafactual: remover da copy os literais fixos do gerador
const LITERAIS = new Set(words(["reúne", "único", "painel", "planilha", "paralela", "completo", "módulo"]));
const noLit = base.map((f) => ({ ...f, copy: f.copy.filter((w) => !LITERAIS.has(w)) }));
show("R8 copy SEM os 7 literais ubíquos", KEY(noLit));

// R9 contrafactual: só páginas landing+dashboard (remove esqueleto CRUD/auth/settings)
const onlyLD = base.map((f) => ({ ...f, components: [...f.landingSeq, ...f.dashboard], architecture: ["landing", "dashboard"] }));
show("R9 só landing+dashboard", KEY(onlyLD));

/* FASE 7 — bootstrap 95% */
function boot(vals: number[], n = 2000) {
  const m: number[] = [];
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < vals.length; k++) s += vals[(Math.random() * vals.length) | 0];
    m.push(s / vals.length);
  }
  m.sort((a, b) => a - b);
  return [m[(n * 0.025) | 0], m[(n * 0.975) | 0]] as const;
}
console.log("\n===== FASE 7 — IC 95% (bootstrap, 2000 reamostragens) =====");
const dims: Array<[string, (a: any, b: any) => number, keyof any]> = [
  ["componentes", jaccard, "components"], ["landingSeq", seqSim, "landingSeq"], ["copy", cosine, "copy"],
  ["pageTypes", jaccard, "architecture"], ["dashboard", jaccard, "dashboard"], ["layout", jaccard, "layout"],
  ["nav", jaccard, "nav"], ["funcionalidades", jaccard, "functionality"], ["visual", jaccard, "visual"],
];
for (const [n, f, k] of dims) {
  const vals = pairs(base, (a, b) => f((a as any)[k], (b as any)[k]));
  const [lo, hi] = boot(vals);
  console.log(`${n.padEnd(16)} média=${avg(vals).toFixed(3)} IC95=[${lo.toFixed(3)}, ${hi.toFixed(3)}] n=${vals.length}`);
}
