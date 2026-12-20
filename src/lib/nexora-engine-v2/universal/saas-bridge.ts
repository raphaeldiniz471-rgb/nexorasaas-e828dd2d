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

export function validateSaasSynthesis(raw: unknown, plan: SemanticPlan, brand: string, prompt: string) {
  const ir = saasSynthesisIR(plan, brand, prompt), checked = validateSynthesis(raw, ir);
  if (!checked.ok) return checked;
  // This bridge replaces only a private dashboard; lists/forms/relations/alerts remain canonical.
  if (checked.synthesis.screens.some(s => !ir.screens.find(t => t.id === s.id)?.blocks.includes("dashboard") || s.nodes.some(n => n.target))) return { ok: false as const, issues: ["A ponte atual aceita somente painéis privados."] };
  return checked;
}

const BRIDGE_CSS = `.nx-free-host{--nu-bg:var(--nx-bg);--nu-fg:var(--nx-text);--nu-muted:var(--nx-text-muted);--nu-surface:var(--nx-surface);--nu-primary:var(--nx-primary);--nu-on-primary:var(--nx-primary-foreground);--nu-line:var(--nx-border);--nu-soft:var(--nx-surface-elevated);--nu-radius:var(--r);--nu-shadow:var(--sh-2)}.nx-free-host input{width:100%;padding:10px 12px;min-height:44px;border:1px solid var(--nu-line);border-radius:var(--nu-radius);background:var(--nu-bg);color:var(--nu-fg);font:inherit}.nx-free-host button{min-height:44px;padding:8px 14px;border:1px solid var(--nu-line);border-radius:var(--nu-radius);background:var(--nu-primary);color:var(--nu-on-primary);font:inherit;cursor:pointer}.nx-free-host button.nu-ghost{background:transparent;color:var(--nu-fg)}.nx-free-host .nu-pill{border:1px solid var(--nu-line);border-radius:99px;padding:2px 8px}.nx-free-host .nu-metrics{margin:0}.nx-free-host .nu-metrics dd{margin-left:0}`;
export const SAAS_SYNTHESIS_RUNTIME = SYNTHESIS_RUNTIME;

function descriptor(s: UniversalSynthesis, ir: UniversalIR, key: string) {
  const entities = ir.entities.map(e => ({ slug: e.slug, label: e.label, title: e.fields.find(f => f.type === "text")?.name ?? null, money: e.fields.filter(f => f.type === "money").map(f => f.name) }));
  return { mode: "canonical_store", project: { key, entities }, synthesis: { bindings: s.bindings, labels: Object.fromEntries(ir.entities.flatMap(e => e.fields.map(f => [`${e.slug}.${f.name}`, `${e.label} · ${f.label}`]))), options: Object.fromEntries(ir.entities.flatMap(e => e.fields.filter(f => f.options).map(f => [`${e.slug}.${f.name}`, f.options]))) }, composition: s };
}

export function applySaasSynthesis(html: string, raw: unknown, plan: SemanticPlan, brand: string, prompt: string): string | null {
  const checked = validateSaasSynthesis(raw, plan, brand, prompt); if (!checked.ok) return null;
  const s = checked.synthesis, ir = saasSynthesisIR(plan, brand, prompt);
  let css = BRIDGE_CSS + SYNTHESIS_CSS.replaceAll(".nx-universal", ".nx-free-host"), out = html;
  for (const sc of s.screens) {
    const native = plan.semantic.screens.find(t => bridgeId(t.id) === sc.id); if (!native) return null;
    const from = out.indexOf(`<section id="s-${native.id}"`), next = out.indexOf('<section id="s-', from + 1), end = next < 0 ? out.indexOf('<div class="nx-toast"', from) : next;
    if (from < 0 || end < 0) return null;
    const segment = out.slice(from, end), start = segment.indexOf('<div class="nx-workarea">'), finish = segment.lastIndexOf('</div></div></section>');
    if (start < 0 || finish < 0) return null;
    const draw = renderSynthesis(sc, () => ""); css += draw.css;
    const replacement = segment.slice(0, start).replace(/<h1>([\s\S]*?)<\/h1>/, "<h2>$1</h2>") + `<div class="nx-workarea nx-free-host" data-nx-universal="${sc.id}">${draw.html}` + segment.slice(finish);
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
      if (!html.includes(renderSynthesis(sc, () => "").html)) return { issues: ["Composição salva divergente."], screens };
      const native = plan.semantic.screens.find(t => bridgeId(t.id) === sc.id); if (native) screens.add(native.id);
    }
    if (JSON.stringify(d.universal) !== JSON.stringify(descriptor(checked.synthesis, ir, d.key))) return { issues: ["Fontes salvas divergentes."], screens: new Set<string>() };
    if (html.match(/<script id="nx-universal-synthesis">([\s\S]*?)<\/script>/)?.[1] !== SAAS_SYNTHESIS_RUNTIME) return { issues: ["Executor da síntese divergente."], screens: new Set<string>() };
    return { issues: [], screens };
  } catch { return { issues: ["Contrato da síntese inválido."], screens }; }
}
