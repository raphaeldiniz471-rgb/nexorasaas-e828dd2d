import { A, B, build } from "./gen";
const pa = build(A, "proj-ironpulse-a");
const pb = build(B, "proj-studiovitta-b");

function pageMap(s: any) { return Object.fromEntries((s.pages ?? []).map((p: any) => [p.slug, (p.sections ?? []).map((x: any) => x.kind)])); }
function jac(a: string[], b: string[]) { const A = new Set(a), B = new Set(b); const i = [...A].filter(x => B.has(x)).length; return i / (new Set([...a, ...b]).size || 1); }

const ma = pageMap(pa.spec), mb = pageMap(pb.spec);
console.log("=== PAGES A ==="); console.log(JSON.stringify(ma, null, 1));
console.log("=== PAGES B ==="); console.log(JSON.stringify(mb, null, 1));
const land = (m: any) => m["/"] ?? m["home"] ?? [];
console.log("landing similarity:", jac(land(ma), land(mb)).toFixed(3));
console.log("dashboard similarity:", jac(ma["dashboard"] ?? [], mb["dashboard"] ?? []).toFixed(3));
const titles = (s: any, slug: string) => (s.pages.find((p: any) => p.slug === slug)?.sections ?? []).flatMap((x: any) => [x.title, x.props?.subtitle, ...(x.props?.items ?? [])].filter((v: any) => typeof v === "string"));
const words = (arr: string[]) => arr.join(" ").toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3);
console.log("landing COPY similarity:", jac(words(titles(pa.spec, "/")), words(titles(pb.spec, "/"))).toFixed(3));
console.log("pages A:", Object.keys(ma).length, "pages B:", Object.keys(mb).length);
console.log("modules A:", pa.arch.modules, "\nmodules B:", pb.arch.modules);
console.log("entities A:", pa.arch.entities.map((e: any) => e.name ?? e));
console.log("entities B:", pb.arch.entities.map((e: any) => e.name ?? e));
const dashA = (pa.spec.pages.find((p: any) => p.slug === "dashboard")?.sections ?? []);
const dashB = (pb.spec.pages.find((p: any) => p.slug === "dashboard")?.sections ?? []);
console.log("KPI A:", JSON.stringify(dashA.find((s: any) => s.kind === "kpi-grid")?.props?.items));
console.log("KPI B:", JSON.stringify(dashB.find((s: any) => s.kind === "kpi-grid")?.props?.items));
const heroA = pa.spec.pages.find((p:any)=>p.slug==="/")?.sections?.[0];
const heroB = pb.spec.pages.find((p:any)=>p.slug==="/")?.sections?.[0];
console.log("HERO A:", JSON.stringify({t:heroA?.title, p:{...heroA?.props, arch:undefined}}).slice(0,400));
console.log("HERO B:", JSON.stringify({t:heroB?.title, p:{...heroB?.props, arch:undefined}}).slice(0,400));
console.log("arch tokens A:", JSON.stringify(heroA?.props?.arch));
console.log("arch tokens B:", JSON.stringify(heroB?.props?.arch));
console.log("auth A:", JSON.stringify(ma["login"]), "auth B:", JSON.stringify(mb["login"]));
