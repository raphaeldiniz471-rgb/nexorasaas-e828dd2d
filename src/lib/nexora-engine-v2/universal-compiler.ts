/** Block 2: pure IR → native HTML/CSS artifacts. Not wired to Creator or transactions. */
import type { BlockFamily } from "./capabilities/registry";
import { validateIR, type IRScreen, type UniversalIR } from "./ir/schema";
import { capabilityBindings, NATIVE_BLOCKS, type CapabilityBinding } from "./universal/blocks";
import { compositionSchema, escapeText as e, publicContentSchema, safeJSON, type CompositionNode, type PublicContentInput } from "./universal/content";
import { universalCSS } from "./universal/style";

export const UNIVERSAL_COMPILER_VERSION = "nexora.compiler.v1" as const;
export interface CompileUniversalInput {
  ir: UniversalIR;
  /** Explicitly public copy/catalog only: no private records, tokens, HTML or scripts. */
  content?: PublicContentInput;
  compositions?: Record<string, CompositionNode>;
}
export interface CompiledUniversalScreen { id: string; path: string; access: IRScreen["access"]; fileName: string; html: string; bindings: CapabilityBinding[]; protected: boolean }
export interface CompiledUniversalProject {
  version: typeof UNIVERSAL_COMPILER_VERSION;
  stage: "compiled_preview";
  executable: false;
  screens: CompiledUniversalScreen[];
  bindings: CapabilityBinding[];
  warnings: string[];
}
export type CompileUniversalResult = { ok: true; project: CompiledUniversalProject } | { ok: false; issues: string[] };

function withinBounds(value: unknown): boolean {
  try { return JSON.stringify(value).length <= 2_000_000; } catch { return false; }
}
function treeIssues(root: CompositionNode, expected: BlockFamily[]): string[] {
  const pending: Array<{ node: CompositionNode; depth: number }> = [{ node: root, depth: 0 }];
  const leaves: BlockFamily[] = [];
  let count = 0;
  while (pending.length) {
    const entry = pending.pop();
    if (!entry) break;
    if (++count > 80 || entry.depth > 8) return ["Composição excede 80 peças ou 8 níveis."];
    const n = entry.node;
    if (!n || typeof n !== "object") return ["Composição inválida."];
    if ("block" in n) leaves.push(n.block);
    else if (Array.isArray(n.children)) {
      if (n.layout === "split" && n.children.length !== 2) return ["Composição split exige exatamente duas peças."];
      pending.push(...n.children.map(node => ({ node, depth: entry.depth + 1 })));
    } else return ["Composição sem peças válidas."];
  }
  if (leaves.length !== expected.length || new Set(leaves).size !== leaves.length || expected.some(b => !leaves.includes(b))) return ["Composição deve incluir cada bloco declarado da tela exatamente uma vez."];
  return [];
}
const anchor = (screen: IRScreen) => `#screen_${screen.id}`;
/** Paths are metadata only until the runtime/router is installed; preview links always resolve in-document. */
function nav(ir: UniversalIR, screen: IRScreen): string {
  const links = ir.screens.map(s => `<a href="${s.id === screen.id ? anchor(screen) : `./${s.id}.html#screen_${s.id}`}"${s.id === screen.id ? ' aria-current="page"' : ""}>${e(s.label)}</a>`).join("");
  return `<nav class="nu-nav" aria-label="Navegação principal">${links}</nav><details class="nu-menu"><summary>Menu</summary><nav class="nu-nav" aria-label="Navegação móvel">${links}</nav></details>`;
}
export function compileUniversalProject(input: CompileUniversalInput): CompileUniversalResult {
  if (!withinBounds(input)) return { ok: false, issues: ["Entrada inválida ou maior que 2 MB."] };
  const validation = validateIR(input.ir);
  if (!validation.ok) return validation;
  const ir = validation.ir;
  // IR paths cannot smuggle script/network destinations; their execution belongs to Block 3.
  if (ir.screens.some(s => !/^\/(?:[a-z0-9_-]+\/?)*$/.test(s.path))) return { ok: false, issues: ["Caminho de tela inválido: use caminhos internos simples."] };
  const parsed = publicContentSchema.safeParse(input.content ?? {});
  if (!parsed.success) return { ok: false, issues: parsed.error.issues.map(i => `content.${i.path.join(".")}: ${i.message}`) };
  const content = parsed.data;
  const families = new Set(ir.modules.map(m => m.block));
  const issues: string[] = [];
  if (content.catalog.length && !families.has("commerce")) issues.push("Catálogo fornecido sem módulo de comércio.");
  if (content.services.length && !families.has("booking")) issues.push("Serviços fornecidos sem módulo de agendamento.");
  if (content.tasks.length && !families.has("routine")) issues.push("Atividades fornecidas sem módulo de rotina.");
  if (content.sections.length && !families.has("presentation")) issues.push("Seções fornecidas sem módulo de apresentação.");
  if (content.sections.some(s => s.faq.length) && !ir.capabilities.resolved.includes("presentation.faq")) issues.push("FAQ fornecido sem capacidade declarada.");
  for (const list of [content.sections, content.catalog, content.services, content.tasks]) if (new Set(list.map(i => i.id)).size !== list.length) issues.push("Conteúdo com identificadores duplicados.");
  const compositions: Record<string, CompositionNode> = {};
  for (const id of Object.keys(input.compositions ?? {})) if (!ir.screens.some(s => s.id === id)) issues.push(`Composição aponta para tela inexistente: ${id}.`);
  for (const screen of ir.screens) {
    for (const block of screen.blocks) if (!ir.modules.some(m => m.block === block && m.screenIds.includes(screen.id))) issues.push(`Tela ${screen.id}: bloco ${block} sem módulo vinculado.`);
    const root = input.compositions?.[screen.id] ?? { layout: "flow", children: screen.blocks.map(block => ({ block })) };
    const errors = treeIssues(root, screen.blocks);
    if (errors.length) { issues.push(...errors.map(x => `${screen.id}: ${x}`)); continue; }
    const checked = compositionSchema.safeParse(root);
    if (!checked.success) { issues.push(`${screen.id}: composição inválida.`); continue; }
    compositions[screen.id] = checked.data;
  }
  if (issues.length) return { ok: false, issues };
  const bindings = capabilityBindings(ir);
  const warnings = [
    "Prévia estrutural: o runtime universal e os serviços não estão conectados; ações de negócio ficam desativadas.",
    ...ir.capabilities.unmetConditions.map(u => `${u.capability}: ${u.reason}`),
    ...ir.modules.filter(m => !m.screenIds.length).map(m => `${m.id}: módulo sem tela; preservado nas dependências, não desenhado.`),
  ];
  if (families.has("commerce") && !content.catalog.length) warnings.push("Catálogo sem conteúdo literal fornecido ao compilador.");
  if (families.has("booking") && !content.services.length) warnings.push("Agenda sem serviços literais fornecidos ao compilador.");
  const css = universalCSS(ir);
  const screens = ir.screens.map(screen => {
    const protectedScreen = screen.access !== "public";
    const screenBindings = bindings.filter(b => screen.blocks.includes(b.block));
    const render = (node: CompositionNode): string => {
      if ("block" in node) {
        const block = NATIVE_BLOCKS[node.block];
        return `<section class="nu-block" data-nx-block="${node.block}" aria-labelledby="block_${screen.id}_${node.block}"><h2 id="block_${screen.id}_${node.block}">${e(block.label)}</h2>${block.render({ ir, screen, content })}</section>`;
      }
      return `<div class="nu-${node.layout}">${node.children.map(render).join("")}</div>`;
    };
    // A private screen is a gate, never hidden HTML containing private data/forms.
    const body = protectedScreen ? `<p class="nu-notice">Esta área exige ${screen.access === "owner" ? "acesso do proprietário" : "uma sessão verificada"}. O conteúdo privado não é incluído nesta prévia.</p>` : render(compositions[screen.id]!);
    const title = screen.path === "/" ? content.title ?? ir.meta.brand : screen.label;
    const description = content.description ?? ir.meta.tagline ?? ir.meta.brand;
    const manifest = { version: UNIVERSAL_COMPILER_VERSION, irVersion: ir.version, mode: "compile_only", screen: { id: screen.id, path: screen.path, access: screen.access }, bindings: screenBindings };
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>${e(title)} · ${e(ir.meta.brand)}</title><meta name="description" content="${e(description)}"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary"><style id="nx-universal-style">${css}</style></head><body class="nx-universal"><a class="nu-skip" href="#screen_${screen.id}">Pular para o conteúdo</a><div class="nu-shell"><header class="nu-header"><strong>${e(ir.meta.brand)}</strong>${nav(ir, screen)}</header><main id="screen_${screen.id}"><h1>${e(title)}</h1><p class="nu-notice">Prévia estrutural — ações de negócio ainda não conectadas.</p>${body}</main><footer class="nu-footer">${e(ir.meta.brand)}</footer></div><script type="application/json" id="nx-data">${safeJSON(manifest)}</script></body></html>`;
    return { id: screen.id, path: screen.path, access: screen.access, fileName: `${screen.id}.html`, html, bindings: screenBindings, protected: protectedScreen };
  });
  return { ok: true, project: { version: UNIVERSAL_COMPILER_VERSION, stage: "compiled_preview", executable: false, screens, bindings, warnings } };
}
