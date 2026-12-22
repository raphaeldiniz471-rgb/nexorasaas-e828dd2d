/** Opt-in presentation over the canonical SaaS executor; never another account or record store. */
import { buildUniversalIR } from "../ir/builder";
import { validateIR, type UniversalIR } from "../ir/schema";
import type { SemanticPlan } from "../saas/semantic-contract";
import { renderSynthesis, validateSynthesis, type UniversalSynthesis } from "./synthesis";
import { SYNTHESIS_CSS, SYNTHESIS_RUNTIME } from "./synthesis-runtime";
import { safeJSON } from "./content";

const bridgeId = (id: string) => id.replace(/-/g, "_");

/** Stable bridge ids are separate from saved SaaS route ids (which may have hyphens). */
export function saasSynthesisIR(plan: SemanticPlan, brand: string, prompt: string): UniversalIR {
  const ir = buildUniversalIR({ prompt: "Crie um SaaS. Dashboard com gráficos e indicadores.", brand });
  ir.entities = plan.requirements.entities.map(e => ({ ...e, view: e.view ?? "table", relations: [], fields: e.fields.map(f => ({ ...f })) }));
  ir.screens = plan.semantic.screens.map(s => ({ id: bridgeId(s.id), path: `/screen_${bridgeId(s.id)}`, label: s.label, access: s.audience === "owner" ? "owner" : s.access, blocks: [s.kind === "dashboard" ? "dashboard" : s.kind === "auth" ? "auth" : s.access === "public" ? "presentation" : "records"], entitySlug: ir.entities.find(e => e.slug === s.entity || e.label === s.entity)?.slug ?? null }));
  ir.modules = ir.modules.map(m => ({ ...m, screenIds: ir.screens.filter(s => s.blocks.includes(m.block)).map(s => s.id), entitySlugs: m.block === "records" ? ir.entities.map(e => e.slug) : [] }));
  ir.flows = [];
  ir.meta.sourceLength = prompt.length;
  const checked = validateIR(ir); if (!checked.ok) throw new Error("Contrato incompatível com a síntese.");
  return checked.ir;
}

type Native = SemanticPlan["semantic"]["screens"][number];
const nativeOf = (plan: SemanticPlan, id: string): Native | undefined => plan.semantic.screens.find(t => bridgeId(t.id) === id);
const isPublicHome = (n: Native | undefined) => !!n && n.access === "public" && n.kind === "presentation" && n.id !== "planos";
/** Bridge id of the public sales page the composition may replace; plans and auth stay native. */
export function publicHomeId(plan: SemanticPlan): string | null { const n = plan.semantic.screens.find(isPublicHome); return n ? bridgeId(n.id) : null; }
const route = (plan: SemanticPlan) => (id: string) => { const n = nativeOf(plan, id); return n ? `#s-${n.id}` : ""; };
const CLAIM = /\d+(?:[.,]\d+)?\s*%|R\$\s*\d[\d.,]*|\b\d[\d.]*\s*(?:mil\s+)?(?:clientes|empresas|usu[aá]rios|avalia[cç][oõ]es|estrelas)\b|depoimentos?|LGPD|ISO\s?\d+|certificad[oa]s?/gi;
/** Sales copy may not state prices, percentages, audiences, testimonials or seals the owner did not write. */
/** The owner's instruction ("Crie um SaaS…") used as page copy; an action label such as "Criar conta" is not one. */
export function isRequestCopy(text: string): boolean { return /^\s*(?:crie|criar|fa[cç]a|gere|construa|quero)\s+(?:um|uma|o|a|meu|minha)?\s*(?:saas|sistema|site|aplicativo|app|plataforma|dashboard|painel)\b/i.test(text); }
export function publicClaimIssues(texts: string[], prompt: string): string[] {
  const said = prompt.toLowerCase();
  return [...new Set(texts.flatMap(t => t.match(CLAIM) ?? []).filter(m => !said.includes(m.toLowerCase())))].map(m => `Afirmação sem base no pedido: ${m}`);
}

export function validateSaasSynthesis(raw: unknown, plan: SemanticPlan, brand: string, prompt: string) {
  const ir = saasSynthesisIR(plan, brand, prompt), checked = validateSynthesis(raw, ir);
  if (!checked.ok) return checked;
  // Private dashboards read the canonical store; the public home is copy and real navigation only. Lists/forms/relations/alerts remain canonical.
  for (const sc of checked.synthesis.screens) {
    const dash = ir.screens.find(t => t.id === sc.id)?.blocks.includes("dashboard");
    if (dash ? sc.nodes.some(n => n.target) : !isPublicHome(nativeOf(plan, sc.id)) || sc.nodes.some(n => n.binding || n.block || (n.target && !["public"].includes(nativeOf(plan, n.target)?.access ?? "") && nativeOf(plan, n.target)?.kind !== "auth")))
      return { ok: false as const, issues: ["A ponte aceita painéis privados e a apresentação pública sem dados."] };
  }
  return checked;
}

const BRIDGE_CSS = `.nx-free-host{--nu-bg:var(--nx-bg);--nu-fg:var(--nx-text);--nu-muted:var(--nx-text-muted);--nu-surface:var(--nx-surface);--nu-primary:var(--nx-primary);--nu-on-primary:var(--nx-primary-foreground);--nu-line:var(--nx-border);--nu-soft:var(--nx-surface-elevated);--nu-radius:var(--r);--nu-shadow:var(--sh-2)}.nx-free-host input{width:100%;padding:10px 12px;min-height:44px;border:1px solid var(--nu-line);border-radius:var(--nu-radius);background:var(--nu-bg);color:var(--nu-fg);font:inherit}.nx-free-host button{min-height:44px;padding:8px 14px;border:1px solid var(--nu-line);border-radius:var(--nu-radius);background:var(--nu-primary);color:var(--nu-on-primary);font:inherit;cursor:pointer}.nx-free-host button.nu-ghost{background:transparent;color:var(--nu-fg)}.nx-free-host .nu-pill{border:1px solid var(--nu-line);border-radius:99px;padding:2px 8px}.nx-free-host .nu-metrics{margin:0}.nx-free-host .nu-metrics dd{margin-left:0}.nx-free-public{display:block;padding-block:var(--sp-7) var(--sp-8);min-width:0}.nx-free-public a{color:inherit;text-decoration:none}.nx-free-public ul{list-style:none;margin:0;padding:0}.nx-free-cover{margin:0 0 var(--sp-6);border-radius:var(--r);overflow:hidden;max-height:340px}.nx-free-cover img{display:block;width:100%;height:100%;max-height:340px;object-fit:cover}`;
export const SAAS_SYNTHESIS_RUNTIME = SYNTHESIS_RUNTIME;

function descriptor(s: UniversalSynthesis, ir: UniversalIR, key: string) {
  const entities = ir.entities.map(e => ({ slug: e.slug, label: e.label, title: e.fields.find(f => f.type === "text")?.name ?? null, money: e.fields.filter(f => f.type === "money").map(f => f.name) }));
  return { mode: "canonical_store", project: { key, entities }, synthesis: { bindings: s.bindings, labels: Object.fromEntries(ir.entities.flatMap(e => e.fields.map(f => [`${e.slug}.${f.name}`, `${e.label} · ${f.label}`]))), options: Object.fromEntries(ir.entities.flatMap(e => e.fields.filter(f => f.options).map(f => [`${e.slug}.${f.name}`, f.options]))) }, composition: s };
}

export function applySaasSynthesis(html: string, raw: unknown, plan: SemanticPlan, brand: string, prompt: string): string | null {
  const checked = validateSaasSynthesis(raw, plan, brand, prompt); if (!checked.ok) return null;
  const s = checked.synthesis, ir = saasSynthesisIR(plan, brand, prompt);
  let css = BRIDGE_CSS + SYNTHESIS_CSS.replaceAll(".nx-universal", ".nx-free-host"), out = html.replace(/<style id="nx-universal-bridge">[\s\S]*?<\/style>/g, "").replace(/<script id="nx-universal-synthesis">[\s\S]*?<\/script>/g, "");
  for (const sc of s.screens) {
    const native = plan.semantic.screens.find(t => bridgeId(t.id) === sc.id); if (!native) return null;
    const from = out.indexOf(`<section id="s-${native.id}"`), next = out.indexOf('<section id="s-', from + 1), end = next < 0 ? out.indexOf('<div class="nx-toast"', from) : next;
    if (from < 0 || end < 0) return null;
    const pub = native.access === "public", segment = out.slice(from, end), start = segment.indexOf(pub ? '<main class="nx-' : '<div class="nx-workarea'), finish = pub ? segment.indexOf('<footer class="nx-public-footer"') : segment.lastIndexOf('</div></div></section>');
    if (start < 0 || finish < start) return null;
    const draw = renderSynthesis(sc, () => "", route(plan)); css += draw.css;
    // Public home: native header/footer stay; the owner's cover photo is kept above the free composition.
    const cover = pub ? segment.slice(start, finish).match(/<img src="[^"]+" alt="" fetchpriority="high">/)?.[0] : null;
    const replacement = pub ? segment.slice(0, start) + `<main class="nx-free-host nx-free-public" data-nx-universal="${sc.id}">${cover ? `<figure class="nx-free-cover">${cover}</figure>` : ""}${draw.html}</main>` + segment.slice(finish)
      : segment.slice(0, start).replace(/<h1>([\s\S]*?)<\/h1>/, "<h2>$1</h2>") + `<div class="nx-workarea nx-free-host" data-nx-universal="${sc.id}">${draw.html}` + segment.slice(finish);
    out = out.slice(0, from) + replacement + out.slice(end);
  }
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
    if (!d.universal) return { issues: html.includes('id="nx-universal-synthesis"') ? ["Síntese sem contrato."] : [], screens };
    const checked = validateSaasSynthesis(d.universal.composition, plan, d.brand, prompt);
    if (!checked.ok) return { issues: checked.issues, screens };
    const ir = saasSynthesisIR(plan, d.brand, prompt);
    for (const sc of checked.synthesis.screens) {
      if (!html.includes(renderSynthesis(sc, () => "", route(plan)).html)) return { issues: ["Composição salva divergente."], screens };
      const native = plan.semantic.screens.find(t => bridgeId(t.id) === sc.id); if (native) screens.add(native.id);
    }
    if (JSON.stringify(d.universal) !== JSON.stringify(descriptor(checked.synthesis, ir, d.key))) return { issues: ["Fontes salvas divergentes."], screens: new Set<string>() };
    if (html.match(/<script id="nx-universal-synthesis">([\s\S]*?)<\/script>/)?.[1] !== SAAS_SYNTHESIS_RUNTIME) return { issues: ["Executor da síntese divergente."], screens: new Set<string>() };
    return { issues: [], screens };
  } catch { return { issues: ["Contrato da síntese inválido."], screens }; }
}
