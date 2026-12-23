/** Opt-in presentation over the canonical SaaS executor; never another account or record store. */
import { buildUniversalIR } from "../ir/builder";
import { validateIR, type UniversalIR } from "../ir/schema";
import type { SemanticPlan } from "../saas/semantic-contract";
import { renderSynthesis, validateSynthesis, type UniversalSynthesis } from "./synthesis";
import { SYNTHESIS_CSS, SYNTHESIS_RUNTIME } from "./synthesis-runtime";
import { safeJSON } from "./content";
import { applyShell, auditShell, shellIssues } from "./saas-shell";

const bridgeId = (id: string) => id.replace(/-/g, "_");

/** Stable bridge ids are separate from saved SaaS route ids (which may have hyphens). */
export function saasSynthesisIR(plan: SemanticPlan, brand: string, prompt: string): UniversalIR {
  const ir = buildUniversalIR({ prompt: "Crie um SaaS. Dashboard com gráficos e indicadores.", brand });
  ir.entities = plan.requirements.entities.map(e => ({ ...e, view: e.view ?? "table", relations: [], fields: e.fields.map(f => ({ ...f })) }));
  ir.screens = plan.semantic.screens.map(s => ({ id: bridgeId(s.id), path: `/screen_${bridgeId(s.id)}`, label: s.label, access: s.audience === "owner" ? "owner" : s.access, blocks: [s.kind === "dashboard" ? "dashboard" : s.kind === "auth" ? "auth" : s.access === "public" ? "presentation" : "records"], entitySlug: ir.entities.find(e => e.slug === s.entity || e.label === s.entity)?.slug ?? null }));
  // Operational screens: the native record area stays whole (block records) and may be framed by that cadastro's own real indicators.
  for (const sc of ir.screens) if (sc.access !== "public" && sc.entitySlug && sc.blocks[0] === "records") sc.blocks = ["records", "dashboard"];
  ir.modules = ir.modules.map(m => ({ ...m, screenIds: ir.screens.filter(s => s.blocks.includes(m.block)).map(s => s.id), entitySlugs: m.block === "records" ? ir.entities.map(e => e.slug) : [] }));
  ir.flows = [];
  ir.meta.sourceLength = prompt.length;
  const checked = validateIR(ir); if (!checked.ok) throw new Error("Contrato incompatível com a síntese.");
  return checked.ir;
}

/** Data pieces allowed around a native record area; its own search, filter and export stay native. */
export const OPERATE_KINDS: readonly string[] = ["metric", "donut", "bars", "funnel", "area", "line"];
const NATIVE_OPEN = "<!--nx-native-->", NATIVE_CLOSE = "<!--/nx-native-->", MARK = "\u0000nx-native\u0000";
/** Bridge ids of record screens whose native area can be framed: plain lists without their own planned zones or indicators. */
export function operateScreenIds(html: string, plan: SemanticPlan): string[] {
  return plan.semantic.screens.filter(s => s.access !== "public" && s.kind !== "dashboard" && s.kind !== "auth" && !s.audience && plan.requirements.entities.some(e => e.slug === s.entity || e.label === s.entity)).filter(s => {
    const from = html.indexOf(`<section id="s-${s.id}"`), next = html.indexOf('<section id="s-', from + 1), seg = from < 0 ? "" : html.slice(from, next < 0 ? undefined : next);
    return seg.includes("data-nx-list=") && !/data-nx-zone=|data-nx-metric=|data-nx-universal=/.test(seg);
  }).map(s => bridgeId(s.id));
}
/** Record-screen compositions removed (they return to the native screen); dashboard and sales page stay. */
export function withoutOperateScreens(s: UniversalSynthesis, plan: SemanticPlan, brand: string, prompt: string): UniversalSynthesis | null {
  const ir = saasSynthesisIR(plan, brand, prompt), keep = s.screens.filter(sc => !ir.screens.find(t => t.id === sc.id)?.blocks.includes("records"));
  if (keep.length === s.screens.length) return s;
  const used = new Set(keep.flatMap(sc => sc.nodes.flatMap(n => n.binding ? [n.binding] : [])));
  return keep.length ? { ...s, screens: keep, bindings: s.bindings.filter(b => used.has(b.id)) } : null;
}
type Native = SemanticPlan["semantic"]["screens"][number];
const nativeOf = (plan: SemanticPlan, id: string): Native | undefined => plan.semantic.screens.find(t => bridgeId(t.id) === id);
const isPublicHome = (n: Native | undefined) => !!n && n.access === "public" && n.kind === "presentation" && n.id !== "planos";
/** Bridge id of the public sales page the composition may replace; plans and auth stay native. */
export function publicHomeId(plan: SemanticPlan): string | null { const n = plan.semantic.screens.find(isPublicHome); return n ? bridgeId(n.id) : null; }
const route = (plan: SemanticPlan) => (id: string) => { const n = nativeOf(plan, id); return n ? `#s-${n.id}` : ""; };
/** Owner-only system screens (accounts, client records) are added by the compiler, outside the contract. */
const SYSTEM_SCREEN = /^nx_(?:accounts|client_records)[a-z0-9_]*$/;
const shellRoute = (plan: SemanticPlan) => (id: string) => route(plan)(id) || (SYSTEM_SCREEN.test(id) ? `#s-${id.replace(/_/g, "-")}` : "");
const CLAIM = /\d+(?:[.,]\d+)?\s*%|R\$\s*\d[\d.,]*|\b\d[\d.]*\s*(?:mil\s+)?(?:clientes|empresas|usu[aá]rios|avalia[cç][oõ]es|estrelas)\b|depoimentos?|LGPD|ISO\s?\d+|certificad[oa]s?/gi;
/** Sales copy may not state prices, percentages, audiences, testimonials or seals the owner did not write. */
/** The owner's instruction ("Crie um SaaS…") used as page copy; an action label such as "Criar conta" is not one. */
export function isRequestCopy(text: string): boolean { return /^\s*(?:crie|criar|fa[cç]a|gere|construa|quero)\s+(?:um|uma|o|a|meu|minha)?\s*(?:saas|sistema|site|aplicativo|app|plataforma|dashboard|painel)\b/i.test(text); }
export function publicClaimIssues(texts: string[], prompt: string): string[] {
  const said = prompt.toLowerCase();
  return [...new Set(texts.flatMap(t => t.match(CLAIM) ?? []).filter(m => !said.includes(m.toLowerCase())))].map(m => `Afirmação sem base no pedido: ${m}`);
}

/** Menu names by bridge id for the screens a frame links: private, real, never sign-in. */
export function shellLabels(plan: SemanticPlan, shell: { nodes: Array<{ target?: string | null; text?: string | null }> }): Map<string, string> {
  return new Map(shell.nodes.flatMap(n => { const t = n.target ? nativeOf(plan, n.target) : undefined; return t && n.target && t.access !== "public" && t.kind !== "auth" ? [[n.target, t.label] as [string, string]] : n.target && SYSTEM_SCREEN.test(n.target) && n.text ? [[n.target, n.text] as [string, string]] : []; }));
}
export function validateSaasSynthesis(raw: unknown, plan: SemanticPlan, brand: string, prompt: string) {
  const ir = saasSynthesisIR(plan, brand, prompt), checked = validateSynthesis(raw, ir, { shell: true });
  if (!checked.ok) return checked;
  if (checked.synthesis.shell) { const issues = shellIssues(checked.synthesis.shell, shellLabels(plan, checked.synthesis.shell), brand); if (issues.length) return { ok: false as const, issues }; }
  // Private dashboards read the canonical store; the public home is copy and real navigation only. Lists/forms/relations/alerts remain canonical.
  for (const sc of checked.synthesis.screens) {
    const screen = ir.screens.find(t => t.id === sc.id), dash = screen?.blocks.includes("dashboard");
    if (screen?.blocks.includes("records")) {
      const used = sc.nodes.flatMap(n => n.binding ? checked.synthesis.bindings.filter(b => b.id === n.binding) : []);
      if (sc.nodes.some(n => n.target) || used.some(b => !OPERATE_KINDS.includes(b.kind) || [...b.queries, ...(b.denominator ? [b.denominator] : [])].some(q => q.entity !== screen.entitySlug)))
        return { ok: false as const, issues: ["Tela de trabalho aceita só indicadores do próprio cadastro."] };
      continue;
    }
    if (dash ? sc.nodes.some(n => n.target) : !isPublicHome(nativeOf(plan, sc.id)) || sc.nodes.some(n => n.binding || n.block || (n.target && !["public"].includes(nativeOf(plan, n.target)?.access ?? "") && nativeOf(plan, n.target)?.kind !== "auth")))
      return { ok: false as const, issues: ["A ponte aceita painéis privados e a apresentação pública sem dados."] };
  }
  return checked;
}

const NU_VARS = "--nu-bg:var(--nx-bg);--nu-fg:var(--nx-text);--nu-muted:var(--nx-text-muted);--nu-surface:var(--nx-surface);--nu-primary:var(--nx-primary);--nu-on-primary:var(--nx-primary-foreground);--nu-line:var(--nx-border);--nu-soft:var(--nx-surface-elevated);--nu-radius:var(--r);--nu-shadow:var(--sh-2);";
const BRIDGE_CSS = `.nx-free-host{${NU_VARS}}.nx-free-host [data-nu-bind] input{width:100%;padding:10px 12px;min-height:44px;border:1px solid var(--nu-line);border-radius:var(--nu-radius);background:var(--nu-bg);color:var(--nu-fg);font:inherit}.nx-free-host [data-nu-bind] button{min-height:44px;padding:8px 14px;border:1px solid var(--nu-line);border-radius:var(--nu-radius);background:var(--nu-primary);color:var(--nu-on-primary);font:inherit;cursor:pointer}.nx-free-host [data-nu-bind] button.nu-ghost{background:transparent;color:var(--nu-fg)}.nx-free-host .nu-pill{border:1px solid var(--nu-line);border-radius:99px;padding:2px 8px}.nx-free-host .nu-metrics{margin:0}.nx-free-host .nu-metrics dd{margin-left:0}.nx-free-public{display:block;padding-block:var(--sp-7) var(--sp-8);min-width:0}.nx-free-public a{color:inherit;text-decoration:none}.nx-free-public ul{list-style:none;margin:0;padding:0}.nx-free-cover{margin:0 0 var(--sp-6);border-radius:var(--r);overflow:hidden;max-height:340px}.nx-free-cover img{display:block;width:100%;height:100%;max-height:340px;object-fit:cover}@media(max-width:700px){.nx-free-public{padding-block:var(--sp-5) var(--sp-7)}.nx-free-host.nx-free-public .nu-free[data-nu-screen]>[class]{padding-inline:0;padding-block:8px 32px;gap:40px}.nx-free-host.nx-free-public .nu-free[data-nu-screen] h1[class]{font-size:clamp(1.6rem,7.4vw,2rem);line-height:1.12;letter-spacing:-.02em;text-wrap:balance}.nx-free-host.nx-free-public .nu-free[data-nu-screen] h2[class]{font-size:clamp(1.3rem,6vw,1.6rem);line-height:1.18;letter-spacing:-.015em}}`;
export const SAAS_SYNTHESIS_RUNTIME = SYNTHESIS_RUNTIME;

function descriptor(s: UniversalSynthesis, ir: UniversalIR, key: string) {
  const entities = ir.entities.map(e => ({ slug: e.slug, label: e.label, title: e.fields.find(f => f.type === "text")?.name ?? null, money: e.fields.filter(f => f.type === "money").map(f => f.name) }));
  return { mode: "canonical_store", project: { key, entities }, synthesis: { bindings: s.bindings, labels: Object.fromEntries(ir.entities.flatMap(e => e.fields.map(f => [`${e.slug}.${f.name}`, `${e.label} · ${f.label}`]))), options: Object.fromEntries(ir.entities.flatMap(e => e.fields.filter(f => f.options).map(f => [`${e.slug}.${f.name}`, f.options]))) }, composition: s };
}

export function applySaasSynthesis(html: string, raw: unknown, plan: SemanticPlan, brand: string, prompt: string): string | null {
  if (html.includes('class="nu-shell"')) return null;
  let checked = validateSaasSynthesis(raw, plan, brand, prompt);
  // A frame the current menu no longer matches (screen added/removed later) is dropped alone; the screens stay composed.
  const bare = (v: unknown) => { const { shell: _drop, ...rest } = v as Record<string, unknown>; return rest; };
  if (!checked.ok && raw && typeof raw === "object" && "shell" in raw) checked = validateSaasSynthesis(bare(raw), plan, brand, prompt);
  if (!checked.ok) return null;
  let s = checked.synthesis; const ir = saasSynthesisIR(plan, brand, prompt);
  let css = BRIDGE_CSS + SYNTHESIS_CSS.replaceAll(".nx-universal", ".nx-free-host"), out = html.replace(/<style id="nx-universal-bridge">[\s\S]*?<\/style>/g, "").replace(/<script id="nx-universal-synthesis">[\s\S]*?<\/script>/g, "");
  for (const sc of s.screens) {
    const native = plan.semantic.screens.find(t => bridgeId(t.id) === sc.id); if (!native) return null;
    const from = out.indexOf(`<section id="s-${native.id}"`), next = out.indexOf('<section id="s-', from + 1), end = next < 0 ? out.indexOf('<div class="nx-toast"', from) : next;
    if (from < 0 || end < 0) return null;
    const pub = native.access === "public", segment = out.slice(from, end), start = segment.indexOf(pub ? '<main class="nx-' : '<div class="nx-workarea'), finish = pub ? segment.indexOf('<footer class="nx-public-footer"') : segment.lastIndexOf('</div></div></section>');
    if (start < 0 || finish < start) return null;
    // Operational screen: the native record area (list, search, forms, actions) goes back whole inside the composition.
    const records = !pub && ir.screens.find(t => t.id === sc.id)?.blocks.includes("records");
    let area = "";
    if (records) {
      const body = segment.slice(segment.indexOf(">", start) + 1, finish), a = body.indexOf(NATIVE_OPEN), z = body.indexOf(NATIVE_CLOSE);
      area = a >= 0 ? (z > a ? body.slice(a + NATIVE_OPEN.length, z) : "") : body.includes("data-nx-universal") ? "" : body;
      if (!area.includes("data-nx-list=")) return null;
    }
    const draw = renderSynthesis(sc, b => b === "records" && area ? NATIVE_OPEN + area + NATIVE_CLOSE : "", route(plan)); css += draw.css;
    // Public home: native header/footer stay; only a photo the owner attached is kept above the composition (the generated cover never is).
    const cover = pub ? segment.slice(start, finish).match(/<img src="(?![^"]*v2-visual-hero)[^"]+" alt="" fetchpriority="high">/)?.[0] : null;
    const replacement = pub ? segment.slice(0, start) + `<main class="nx-free-host nx-free-public" data-nx-universal="${sc.id}">${cover ? `<figure class="nx-free-cover">${cover}</figure>` : ""}${draw.html}</main>` + segment.slice(finish)
      : segment.slice(0, start).replace(/<h1>([\s\S]*?)<\/h1>/, "<h2>$1</h2>") + `<div class="nx-workarea nx-free-host" data-nx-universal="${sc.id}">${draw.html}` + segment.slice(finish);
    out = out.slice(0, from) + replacement + out.slice(end);
  }
  if (s.shell) { const framed = applyShell(out, s.shell, shellRoute(plan)); if (framed) { out = framed.html; css += framed.css.replace(".nu-shell{", `.nu-shell{${NU_VARS}`); } else s = bare(s) as typeof s; }
  const dataRE = /(<script type="application\/json" id="nx-data">)([\s\S]*?)(<\/script>)/;
  let changed = false;
  out = out.replace(dataRE, (_m, a, text, z) => {
    const d = JSON.parse(text);
    d.universal = descriptor(s, ir, d.key);
    changed = true; return a + safeJSON(d) + z;
  });
  return changed ? out.replace("</head>", `<style id="nx-universal-bridge">${css}</style></head>`).replace("</body>", `<script id="nx-universal-synthesis">${SAAS_SYNTHESIS_RUNTIME}</script></body>`) : null;
}

/** Audit persisted metadata and the exact compiled tree. A made-up descriptor cannot authorize arbitrary JS/HTML. */
export function auditSaasSynthesis(html: string, plan: SemanticPlan, prompt: string): { issues: string[]; screens: Set<string> } {
  const screens = new Set<string>();
  try {
    const d = JSON.parse(html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}");
    if (!d.universal) return { issues: html.includes('id="nx-universal-synthesis"') || html.includes('class="nu-shell"') ? ["Síntese sem contrato."] : [], screens };
    const checked = validateSaasSynthesis(d.universal.composition, plan, d.brand, prompt);
    if (!checked.ok) return { issues: checked.issues, screens };
    const ir = saasSynthesisIR(plan, d.brand, prompt), frame = auditShell(html, checked.synthesis.shell, shellRoute(plan), new Set(checked.synthesis.shell?.nodes.flatMap(n => n.target && (nativeOf(plan, n.target)?.audience === "owner" || SYSTEM_SCREEN.test(n.target)) ? [shellRoute(plan)(n.target)] : []) ?? []));
    if (frame.length) return { issues: frame, screens };
    for (const sc of checked.synthesis.screens) {
      if (ir.screens.find(t => t.id === sc.id)?.blocks.includes("records")) {
        // The exact tree must surround one untouched native record area.
        const [head, tail] = renderSynthesis(sc, b => b === "records" ? MARK : "", route(plan)).html.split(MARK), at = html.indexOf(head + NATIVE_OPEN), end = at < 0 ? -1 : html.indexOf(NATIVE_CLOSE + tail, at);
        if (tail === undefined || at < 0 || end < 0 || !html.slice(at, end).includes("data-nx-list=") || html.slice(at + head.length + NATIVE_OPEN.length, end).includes(NATIVE_OPEN)) return { issues: ["Composição salva divergente."], screens };
      } else
      if (!html.includes(renderSynthesis(sc, () => "", route(plan)).html)) return { issues: ["Composição salva divergente."], screens };
      const native = plan.semantic.screens.find(t => bridgeId(t.id) === sc.id); if (native) screens.add(native.id);
    }
    if (JSON.stringify(d.universal) !== JSON.stringify(descriptor(checked.synthesis, ir, d.key))) return { issues: ["Fontes salvas divergentes."], screens: new Set<string>() };
    if (html.match(/<script id="nx-universal-synthesis">([\s\S]*?)<\/script>/)?.[1] !== SAAS_SYNTHESIS_RUNTIME) return { issues: ["Executor da síntese divergente."], screens: new Set<string>() };
    return { issues: [], screens };
  } catch { return { issues: ["Contrato da síntese inválido."], screens }; }
}
