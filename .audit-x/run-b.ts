/* FASE 4/5 — experimentos controlados de atribuição. */
import { PROJECTS } from "./projects";
import { build, jaccard, cosine, seqSim, words } from "./core";
import { features, report, DIMS } from "./run-a";
import { composeUI } from "../src/lib/ui-composer.server";

const avg = (x: number[]) => (x.length ? x.reduce((s, v) => s + v, 0) / x.length : 0);
function pair<T>(fs: T[], f: (a: T, b: T) => number) {
  const v: number[] = [];
  for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) v.push(f(fs[i], fs[j]));
  return v;
}

/* ---- B: mesmas RESPOSTAS para todos, só o seed/projectId muda ----
   isola a diversidade produzida pelo Architecture Engine + jitter. */
function expB() {
  const base = PROJECTS[0].a;
  const fs = PROJECTS.map((p, i) => features(`b${i}`, "x", build(base, `seed-${p.id}`)));
  report(fs, "B — respostas IDÊNTICAS, seeds diferentes (diversidade só do Arch Engine/jitter)");
}

/* ---- C: respostas diferentes, MESMO seed/projectId ----
   isola a diversidade produzida pelo questionário/Documento Mestre. */
function expC() {
  const fs = PROJECTS.map((p) => features(p.id, p.niche, build(p.a, "SEED-FIXO")));
  report(fs, "C — respostas DIFERENTES, seed IDÊNTICO (diversidade só do Documento Mestre)");
}

/* ---- D: origem lexical da copy da landing ----
   token da landing veio das respostas do usuário ou foi inventado pelo gerador? */
function expD() {
  const rows = PROJECTS.map((p) => {
    const b = build(p.a, p.id);
    const f = features(p.id, p.niche, b);
    const a: any = p.a;
    const userVocab = new Set(words([a.name, a.description, a.problem, a.goal, a.audience, a.business, a.systemType, ...(a.modules ?? []), ...(a.roles ?? []), ...(a.automations ?? []), ...(a.aiFeatures ?? []), ...(a.integrations ?? [])]));
    return {
      id: p.id,
      fromUser: f.copy.filter((w) => userVocab.has(w)),
      fromGenerator: f.copy.filter((w) => !userVocab.has(w)),
      total: f.copy,
    };
  });
  const sTotal = avg(pair(rows, (a, b) => cosine(a.total, b.total)));
  const sUser = avg(pair(rows, (a, b) => cosine(a.fromUser, b.fromUser)));
  const sGen = avg(pair(rows, (a, b) => cosine(a.fromGenerator, b.fromGenerator)));
  const shareGen = avg(rows.map((r) => r.fromGenerator.length / Math.max(1, r.total.length)));
  console.log("\n===== D — origem lexical da copy da landing =====");
  console.log(`copy total (cosseno médio)              = ${sTotal.toFixed(3)}`);
  console.log(`só tokens vindos das RESPOSTAS          = ${sUser.toFixed(3)}`);
  console.log(`só tokens INVENTADOS pelo gerador       = ${sGen.toFixed(3)}`);
  console.log(`% de tokens da landing que são do gerador = ${(shareGen * 100).toFixed(1)}%`);
  // top tokens do gerador presentes em TODOS os projetos
  const cnt: Record<string, number> = {};
  rows.forEach((r) => new Set(r.fromGenerator).forEach((w) => (cnt[w] = (cnt[w] ?? 0) + 1)));
  const ubiq = Object.entries(cnt).filter(([, c]) => c >= rows.length * 0.9).sort((a, b) => b[1] - a[1]);
  console.log(`tokens do gerador presentes em >=90% dos projetos (${ubiq.length}): ${ubiq.slice(0, 40).map(([w, c]) => `${w}(${c})`).join(" ")}`);
}

/* ---- E: origem estrutural — quais kinds aparecem em ~todos os projetos ---- */
function expE() {
  const fs = PROJECTS.map((p) => features(p.id, p.niche, build(p.a, p.id)));
  const univ: Record<string, number> = {};
  fs.forEach((f) => new Set(f.components).forEach((k) => (univ[k] = (univ[k] ?? 0) + 1)));
  const ubiquitous = new Set(Object.entries(univ).filter(([, c]) => c === fs.length).map(([k]) => k));
  console.log("\n===== E — kinds universais (presentes em 100% dos 42 projetos) =====");
  console.log([...ubiquitous].join(", "));
  const jTotal = avg(pair(fs, (a, b) => jaccard(a.components, b.components)));
  const jNoUbi = avg(pair(fs, (a, b) => jaccard(a.components.filter((k) => !ubiquitous.has(k)), b.components.filter((k) => !ubiquitous.has(k)))));
  console.log(`jaccard componentes COM universais  = ${jTotal.toFixed(3)}`);
  console.log(`jaccard componentes SEM universais  = ${jNoUbi.toFixed(3)}`);
  // por página: contribuição de cada tipo de página para a similaridade
  const byType: Record<string, string[][]> = {};
  PROJECTS.forEach((p) => {
    const spec: any = build(p.a, p.id).spec;
    (spec.pages ?? []).forEach((pg: any) => {
      const t = String(pg.type);
      (byType[t] ??= []).push(((pg.sections ?? []) as any[]).map((s) => s.kind));
    });
  });
  console.log("\nsimilaridade média DENTRO de cada tipo de página (jaccard de kinds):");
  for (const t of Object.keys(byType)) {
    const v = avg(pair(byType[t], (a, b) => jaccard(a, b)));
    console.log(`  ${t.padEnd(10)} n=${String(byType[t].length).padEnd(4)} jaccard=${v.toFixed(3)} seq=${avg(pair(byType[t], (a, b) => seqSim(a, b))).toFixed(3)}`);
  }
}

/* ---- F: composeUI com blueprint VAZIO — quem cria o esqueleto de páginas? ---- */
function expF() {
  const spec: any = {
    projectId: "probe", systemType: "saas",
    intention: { goal: "", audience: "", business: "", summary: "", niche: null },
    entities: [{ name: "coisa", fields: [{ name: "nome", type: "string" }], relations: [] }],
    modules: [], pages: [], routes: [], components: [], navigation: [], integrations: [],
    blueprint: { pages: [] },
  };
  const out: any = composeUI(spec, "saas", undefined, "probe");
  console.log("\n===== F — composeUI com blueprint VAZIO =====");
  console.log("páginas injetadas:", (out.blueprint?.pages ?? []).map((p: any) => `${p.type}:${p.slug || "/"}`).join(" | "));
  const land = (out.blueprint?.pages ?? []).find((p: any) => p.type === "landing");
  console.log("seções da landing:", ((land?.sections ?? []) as any[]).map((s) => s.kind).join(","));
}

/* ---- G: landing — núcleo obrigatório vs blocos extras ---- */
function expG() {
  const fs = PROJECTS.map((p) => features(p.id, p.niche, build(p.a, p.id)));
  const CORE = new Set(["hero", "benefits", "features", "how-it-works", "testimonials", "pricing", "faq", "cta", "footer"]);
  const core = fs.map((f) => f.landingSeq.filter((k) => CORE.has(k)));
  const extra = fs.map((f) => f.landingSeq.filter((k) => !CORE.has(k)));
  console.log("\n===== G — landing: núcleo contratual vs blocos extras =====");
  console.log(`jaccard núcleo   = ${avg(pair(core, jaccard)).toFixed(3)}  (seq ${avg(pair(core, seqSim)).toFixed(3)})`);
  console.log(`jaccard extras   = ${avg(pair(extra, jaccard)).toFixed(3)}  (seq ${avg(pair(extra, seqSim)).toFixed(3)})`);
  console.log(`jaccard completo = ${avg(pair(fs.map((f) => f.landingSeq), jaccard)).toFixed(3)}  (seq ${avg(pair(fs.map((f) => f.landingSeq), seqSim)).toFixed(3)})`);
  console.log(`tamanho médio núcleo=${avg(core.map((c) => c.length)).toFixed(1)} extras=${avg(extra.map((c) => c.length)).toFixed(1)}`);
}

const which = process.argv[2] ?? "all";
if (which === "all" || which === "B") expB();
if (which === "all" || which === "C") expC();
if (which === "all" || which === "D") expD();
if (which === "all" || which === "E") expE();
if (which === "all" || which === "F") expF();
if (which === "all" || which === "G") expG();
void DIMS;
