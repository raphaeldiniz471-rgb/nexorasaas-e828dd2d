/** Block 2: pure IR → native HTML/CSS artifacts. Block 3: opt-in local runtime. Not wired to Creator or server transactions. */
import type { BlockFamily } from "./capabilities/registry";
import { validateIR, type IRScreen, type UniversalIR } from "./ir/schema";
import { capabilityBindings, NATIVE_BLOCKS, whatsappNumber, type CapabilityBinding } from "./universal/blocks";
import { compositionSchema, escapeText as e, publicContentSchema, safeJSON, type CompositionNode, type PublicContentInput } from "./universal/content";
import { universalCSS } from "./universal/style";
import { UNIVERSAL_PIX_RUNTIME, UNIVERSAL_RUNTIME } from "./universal/runtime";

export const UNIVERSAL_COMPILER_VERSION = "nexora.compiler.v1" as const;
export interface CompileUniversalInput {
  ir: UniversalIR;
  /** Explicitly public copy/catalog only: no private records, tokens, HTML or scripts. */
  content?: PublicContentInput;
  compositions?: Record<string, CompositionNode>;
  /** Block 3 opt-in: public screens run on the device, storage scoped by this key. Absent = Block 2 preview. */
  runtime?: { projectKey: string };
}
export interface CompiledUniversalScreen { id: string; path: string; access: IRScreen["access"]; fileName: string; html: string; bindings: CapabilityBinding[]; protected: boolean }
export interface CompiledUniversalProject {
  version: typeof UNIVERSAL_COMPILER_VERSION;
  stage: "compiled_preview" | "local_runtime";
  /** True only for device-local execution; server-enforced capabilities stay pending. */
  executable: boolean;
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
  const runtime = input.runtime ?? null;
  if (runtime && !/^[a-z0-9_-]{1,64}$/.test(runtime.projectKey)) return { ok: false, issues: ["Chave de projeto inválida para a execução local."] };
  const families = new Set(ir.modules.map(m => m.block));
  const issues: string[] = [];
  // Bound the worst 200-item cart × 99 units in cents before emitting a numeric executor.
  for (const i of [...content.catalog, ...content.services]) if (i.price !== undefined && (!Number.isSafeInteger(Math.round(i.price * 100)) || Math.round(i.price * 100) > Math.floor(Number.MAX_SAFE_INTEGER / 19800))) issues.push(`Preço fora do limite numérico seguro: ${i.id}.`);
  if (content.catalog.length && !families.has("commerce")) issues.push("Catálogo fornecido sem módulo de comércio.");
  if (content.services.length && !families.has("booking")) issues.push("Serviços fornecidos sem módulo de agendamento.");
  if (content.tasks.length && !families.has("routine")) issues.push("Atividades fornecidas sem módulo de rotina.");
  if (content.sections.length && !families.has("presentation")) issues.push("Seções fornecidas sem módulo de apresentação.");
  if (content.sections.some(s => s.faq.length) && !ir.capabilities.resolved.includes("presentation.faq")) issues.push("FAQ fornecido sem capacidade declarada.");
  if (content.pixKey && !ir.capabilities.resolved.includes("commerce.payment")) issues.push("Chave Pix fornecida sem capacidade de pagamento declarada.");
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
  const bindings = capabilityBindings(ir, !!runtime);
  const warnings = [
    runtime
      ? "Execução local: carrinho, pedidos, horários solicitados, registros e rotina ficam salvos no aparelho; contas, áreas privadas, pagamento confirmado e agenda compartilhada não estão conectados."
      : "Prévia estrutural: o runtime universal e os serviços não estão conectados; ações de negócio ficam desativadas.",
    ...ir.capabilities.unmetConditions.map(u => `${u.capability}: ${u.reason}`),
    ...ir.modules.filter(m => !m.screenIds.length).map(m => `${m.id}: módulo sem tela; preservado nas dependências, não desenhado.`),
  ];
  if (families.has("commerce") && !content.catalog.length) warnings.push("Catálogo sem conteúdo literal fornecido ao compilador.");
  if (families.has("booking") && !content.services.length) warnings.push("Agenda sem serviços literais fornecidos ao compilador.");
  const css = universalCSS(ir);
  const cents = (price: number | undefined) => price === undefined ? null : Math.round(price * 100);
  const open = ir.screens.filter(s => s.access === "public");
  // Shared by every public screen: which families and public record lists exist, for real local counts.
  const projectInfo = runtime ? {
    key: runtime.projectKey,
    blocks: [...new Set(open.flatMap(s => s.blocks))],
    entities: open.filter(s => s.blocks.includes("records") && s.entitySlug).flatMap(s => { const ent = ir.entities.find(x => x.slug === s.entitySlug); return ent ? [{ slug: ent.slug, label: ent.label }] : []; }),
  } : null;
  const screenData = (screen: IRScreen) => {
    const ent = screen.blocks.includes("records") ? ir.entities.find(x => x.slug === screen.entitySlug) : undefined;
    return {
      brand: ir.meta.brand, whatsapp: whatsappNumber(ir.facts.whatsapp),
      ...(screen.blocks.includes("commerce") ? { catalog: content.catalog.map(i => ({ id: i.id, title: i.title, cents: cents(i.price) })), pixKey: content.pixKey ?? null } : {}),
      ...(screen.blocks.includes("booking") ? { services: content.services.map(i => ({ id: i.id, title: i.title, cents: cents(i.price) })) } : {}),
      ...(ent ? { entity: { slug: ent.slug, singular: ent.singular, fields: ent.fields.map(f => ({ name: f.name, label: f.label, type: f.type, required: f.required })) } } : {}),
    };
  };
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
    // Private screens never receive the runtime or any content: they stay a gate until accounts are connected.
    const live = !!projectInfo && !protectedScreen;
    const manifest = { version: UNIVERSAL_COMPILER_VERSION, irVersion: ir.version, mode: live ? "runtime_local" : "compile_only", screen: { id: screen.id, path: screen.path, access: screen.access }, bindings: screenBindings, ...(live ? { project: projectInfo, data: screenData(screen) } : {}) };
    const notice = live ? "Funciona neste aparelho: o que você registrar fica salvo aqui. Contas, confirmação de pagamento e agenda compartilhada ainda não estão conectadas." : "Prévia estrutural — ações de negócio ainda não conectadas.";
    // Inline-only and no network: the runtime cannot load or send anything.
    const csp = live ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">` : "";
    const scripts = live ? `${content.pixKey && screen.blocks.includes("commerce") ? `<script id="nx-universal-pix">${UNIVERSAL_PIX_RUNTIME}</script>` : ""}<script id="nx-universal-runtime">${UNIVERSAL_RUNTIME}</script>` : "";
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">${csp}<title>${e(title)} · ${e(ir.meta.brand)}</title><meta name="description" content="${e(description)}"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary"><style id="nx-universal-style">${css}</style></head><body class="nx-universal"><a class="nu-skip" href="#screen_${screen.id}">Pular para o conteúdo</a><div class="nu-shell"><header class="nu-header"><strong>${e(ir.meta.brand)}</strong>${nav(ir, screen)}</header><main id="screen_${screen.id}"><h1>${e(title)}</h1><p class="nu-notice">${notice}</p>${body}</main><footer class="nu-footer">${e(ir.meta.brand)}</footer></div><script type="application/json" id="nx-data">${safeJSON(manifest)}</script>${scripts}</body></html>`;
    return { id: screen.id, path: screen.path, access: screen.access, fileName: `${screen.id}.html`, html, bindings: screenBindings, protected: protectedScreen };
  });
  return { ok: true, project: { version: UNIVERSAL_COMPILER_VERSION, stage: runtime ? "local_runtime" : "compiled_preview", executable: !!runtime, screens, bindings, warnings } };
}
