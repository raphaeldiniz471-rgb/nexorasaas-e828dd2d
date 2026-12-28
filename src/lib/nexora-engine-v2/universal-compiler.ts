/** Block 2: pure IR → native HTML/CSS artifacts. Block 3: opt-in local runtime. Not wired to Creator or server transactions. */
import type { BlockFamily } from "./capabilities/registry";
import { compileCommerceContract, type CompiledCommerceContract } from "./universal/compiled-commerce";
import { validateIR, type IRScreen, type UniversalIR } from "./ir/schema";
import { capabilityBindings, groupField, NATIVE_BLOCKS, recordView, whatsappNumber, type CapabilityBinding } from "./universal/blocks";
import { designInputSchema, designSignature, universalDesign, type UniversalDesign, type UniversalDesignInput } from "./universal/design";
import { compositionSchema, escapeText as e, publicContentSchema, safeJSON, type CompositionNode, type PublicContentInput } from "./universal/content";
import { universalCSS } from "./universal/style";
import { UNIVERSAL_PIX_RUNTIME, UNIVERSAL_RUNTIME } from "./universal/runtime";

import { validateSynthesis, renderSynthesis, removeDuplicateSynthesisRail, type UniversalSynthesis } from "./universal/synthesis";
import { SYNTHESIS_CSS, SYNTHESIS_RUNTIME } from "./universal/synthesis-runtime";

export const UNIVERSAL_COMPILER_VERSION = "nexora.compiler.v1" as const;
export interface CompileUniversalInput {
  ir: UniversalIR;
  /** Explicitly public copy/catalog only: no private records, tokens, HTML or scripts. */
  content?: PublicContentInput;
  compositions?: Record<string, CompositionNode>;
  /** Validated free presentation; native actions and account gates stay authoritative. */
  synthesis?: UniversalSynthesis;
  /** Block 3 opt-in: public screens run on the device, storage scoped by this key. Absent = Block 2 preview. */
  runtime?: {
    projectKey: string;
    /** Opt-in: private screens run as a management preview on this device (no account, no cloud). Absent = gate. */
    privatePreview?: boolean;
  };
  /** Owner or caller direction per axis; anything omitted is derived from the project itself. */
  design?: UniversalDesignInput;
  /** Request text, read only for explicit wording about look and navigation. */
  prompt?: string;
}
export interface CompiledUniversalScreen { id: string; path: string; access: IRScreen["access"]; fileName: string; html: string; bindings: CapabilityBinding[]; /** true = gate without content. */ protected: boolean; /** true = private screen running only on this device. */ devicePreview: boolean }
export interface UniversalDesignTokens {
  mode: "dark" | "light";
  primary?: string;
  background?: string;
  foreground?: string;
  fontFamily: string;
  displayFont: string;
  radius: number;
}
export interface CompiledUniversalProject {
  version: typeof UNIVERSAL_COMPILER_VERSION;
  stage: "compiled_preview" | "local_runtime";
  /** True only for device-local execution; server-enforced capabilities stay pending. */
  executable: boolean;
  design: UniversalDesign;
  /** Visual tokens derived only from the validated IR; no runtime or business authority. */
  tokens: UniversalDesignTokens;
  screens: CompiledUniversalScreen[];
  bindings: CapabilityBinding[];
  warnings: string[];
  /** Sovereign commercial projection compiled exclusively from UniversalIR.commerce. */
  commerce?: CompiledCommerceContract;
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
/** Field that names a record in lists and links: a plain text that is not a link, else any own text. */
function recordTitle(ent: UniversalIR["entities"][number]): string | null {
  const own = ent.fields.filter(f => !ent.relations.some(r => r.field === f.name) && f.type !== "calc");
  return (own.find(f => f.type === "text") ?? own.find(f => f.type === "longtext") ?? own[0] ?? ent.fields[0])?.name ?? null;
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
  const compiledCommerceResult = ir.commerce ? compileCommerceContract(ir.commerce) : null;
  if (compiledCommerceResult && !compiledCommerceResult.ok) return compiledCommerceResult;
  const compiledCommerce = compiledCommerceResult?.ok ? compiledCommerceResult.commerce : undefined;
  // One validated projection is shared by the project result and every live screen manifest.
  // Reassert server-only authorities at the universal boundary; financial limits remain compiler-derived.
  const commerceProjection: CompiledCommerceContract | undefined = compiledCommerce ? {
    ...compiledCommerce,
    cart: { ...compiledCommerce.cart, totalsAuthority: "server" },
    order: { ...compiledCommerce.order, priceAuthority: "server" },
    shipping: {
      ...compiledCommerce.shipping,
      methods: compiledCommerce.shipping.methods.map(method => ({ ...method })),
      calculationAuthority: "server",
    },
    coupons: compiledCommerce.coupons.map(coupon => ({ ...coupon })),
    financialLimits: { ...compiledCommerce.financialLimits },
    paymentPolicy: { ...compiledCommerce.paymentPolicy, authority: "server", browserMayConfirm: false },
  } : undefined;
  const synthesisCheck = input.synthesis ? validateSynthesis(input.synthesis, ir) : null;
  if (synthesisCheck && !synthesisCheck.ok) return synthesisCheck;
  const synthesis = synthesisCheck?.ok ? removeDuplicateSynthesisRail(synthesisCheck.synthesis) : null;
  // IR paths cannot smuggle script/network destinations; their execution belongs to Block 3.
  if (ir.screens.some(s => !/^\/(?:[a-z0-9_-]+\/?)*$/.test(s.path))) return { ok: false, issues: ["Caminho de tela inválido: use caminhos internos simples."] };
  const parsed = publicContentSchema.safeParse(input.content ?? {});
  if (!parsed.success) return { ok: false, issues: parsed.error.issues.map(i => `content.${i.path.join(".")}: ${i.message}`) };
  const content = {
    ...parsed.data,
    // A validated CommerceContract is the source of compiled identity and pricing when present.
    ...(compiledCommerce ? { catalog: compiledCommerce.products.map(product => {
      const inputItem = parsed.data.catalog.find(c =>
        c.id === product.id ||
        c.id === product.slug ||
        c.title.trim().toLocaleLowerCase("pt-BR") === product.name.trim().toLocaleLowerCase("pt-BR")
      );
      return {
        id: product.id,
        title: product.name,
        ...(product.image ? { image: product.image } : inputItem?.image ? { image: inputItem.image } : {}),
        ...(product.description ? { description: product.description } : inputItem?.description ? { description: inputItem.description } : {}),
        ...(product.priceCents !== null ? { price: product.priceCents / 100 } : {}),
      };
    }) } : {}),
  };
  const runtime = input.runtime ?? null;
  if (runtime && !/^[a-z0-9_-]{1,64}$/.test(runtime.projectKey)) return { ok: false, issues: ["Chave de projeto inválida para a execução local."] };
  const wanted = designInputSchema.safeParse(input.design ?? {});
  if (!wanted.success) return { ok: false, issues: wanted.error.issues.map(i => `design.${i.path.join(".")}: ${i.message}`) };
  const design = universalDesign(ir, typeof input.prompt === "string" ? input.prompt.slice(0, 20000) : "", wanted.data);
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
    // Without a caller composition the project's own direction arranges the blocks (split needs exactly two).
    const auto = screen.blocks.length < 2 || (design.layout === "split" && screen.blocks.length !== 2) ? "flow" : design.layout;
    const root = input.compositions?.[screen.id] ?? { layout: auto, children: screen.blocks.map(block => ({ block })) };
    const errors = treeIssues(root, screen.blocks);
    if (errors.length) { issues.push(...errors.map(x => `${screen.id}: ${x}`)); continue; }
    const checked = compositionSchema.safeParse(root);
    if (!checked.success) { issues.push(`${screen.id}: composição inválida.`); continue; }
    compositions[screen.id] = checked.data;
  }
  if (issues.length) return { ok: false, issues };
  const bindings = capabilityBindings(ir, !!runtime).map(b => runtime && synthesis?.bindings.some(x => ["area", "line", "bars", "donut", "funnel"].includes(x.kind)) && b.capability === "dashboard.charts" ? { ...b, execution: "local_device" as const } : b);
  const warnings = [
    runtime
      ? "Execução local: carrinho, pedidos, horários solicitados, registros e rotina ficam salvos no aparelho; contas, áreas privadas, pagamento confirmado e agenda compartilhada não estão conectados."
      : "Prévia estrutural: o runtime universal e os serviços não estão conectados; ações de negócio ficam desativadas.",
    ...(synthesis?.warnings ?? []),
    ...ir.capabilities.unmetConditions.map(u => `${u.capability}: ${u.reason}`),
    ...ir.modules.filter(m => !m.screenIds.length).map(m => `${m.id}: módulo sem tela; preservado nas dependências, não desenhado.`),
  ];
  if (families.has("commerce") && !compiledCommerce?.products.length) warnings.push("Contrato comercial sem produtos declarados.");
  if (families.has("booking") && !content.services.length) warnings.push("Agenda sem serviços literais fornecidos ao compilador.");
  for (const ent of ir.entities) if (recordView(ent.view) !== ent.view) warnings.push(`${ent.label}: a visão "${ent.view}" ainda não é desenhada por este compilador; os registros aparecem em fichas.`);
  if (runtime?.privatePreview && ir.screens.some(x => x.access !== "public")) warnings.push("Prévia de gestão: telas privadas funcionam só neste aparelho, sem conta nem proteção; não é isolamento entre usuários.");
  const tokens: UniversalDesignTokens = {
    mode: ir.visual.theme,
    ...(ir.visual.accent ? { primary: ir.visual.accent } : {}),
    ...(ir.visual.palette ? { background: ir.visual.palette.bg, foreground: ir.visual.palette.fg } : {}),
    fontFamily: ir.visual.fontFamily,
    displayFont: ir.visual.displayFont,
    radius: ir.visual.radius,
  };
  const css = universalCSS(ir, design);
  const cents = (price: number | undefined) => price === undefined ? null : Math.round(price * 100);
  const gated = (s: IRScreen) => s.access !== "public" && !runtime?.privatePreview;
  const open = ir.screens.filter(s => !gated(s));
  const liveEntities = open.filter(s => s.blocks.includes("records") && s.entitySlug).flatMap(s => { const ent = ir.entities.find(x => x.slug === s.entitySlug); return ent ? [ent] : []; }).filter((ent, i, all) => all.indexOf(ent) === i);
  // Shared by every live screen: which families and public record lists exist, for real local counts.
  const projectInfo = runtime ? {
    key: runtime.projectKey,
    blocks: [...new Set(open.flatMap(s => s.blocks))],
    entities: liveEntities.map(ent => { const g = groupField(ent); return { slug: ent.slug, label: ent.label, title: recordTitle(ent), money: ent.fields.filter(f => f.type === "money").map(f => ({ name: f.name, label: f.label })), status: g ? { name: g.name, label: g.label, options: g.options ?? [] } : null }; }),
    // Links between cadastros that both run here: the runtime refuses or clears them on deletion.
    refs: liveEntities.flatMap(ent => ent.relations.filter(r => liveEntities.some(t => t.slug === r.targetEntity)).map(r => ({ from: ent.slug, field: r.field, target: r.targetEntity, onDelete: r.onDelete }))),
  } : null;
  const screenData = (screen: IRScreen) => {
    const ent = screen.blocks.includes("records") ? ir.entities.find(x => x.slug === screen.entitySlug) : undefined;
    return {
      brand: ir.meta.brand, whatsapp: whatsappNumber(ir.facts.whatsapp), contact: content.contact ?? null, cover: content.cover ?? null, images: content.images,
      ...(screen.blocks.includes("commerce") ? {
        ...(commerceProjection ? { commerce: commerceProjection } : {}),
        catalog: compiledCommerce
          ? compiledCommerce.products.map(product => ({
            id: product.id,
            title: product.name,
            cents: product.priceCents,
            image: product.image,
            description: product.description,
            categoryId: product.categoryId,
            variantIds: product.variantIds,
            variants: compiledCommerce.variants.filter(variant => variant.productId === product.id).map(variant => ({
              id: variant.id, sku: variant.sku, attributes: variant.attributes, priceCents: variant.priceCents,
            })),
          }))
          : content.catalog.map(i => ({ id: i.id, title: i.title, cents: cents(i.price) })),
        pixKey: content.pixKey ?? null,
      } : {}),
      ...(screen.blocks.includes("booking") ? { services: content.services.map(i => ({ id: i.id, title: i.title, cents: cents(i.price) })) } : {}),
      ...(ent ? { entity: { slug: ent.slug, label: ent.label, singular: ent.singular, view: recordView(ent.view), group: groupField(ent)?.name ?? null, fields: ent.fields.map(f => ({ name: f.name, label: f.label, type: f.type, required: f.required, ...(f.options?.length ? { options: f.options } : {}) })), relations: ent.relations.filter(r => liveEntities.some(t => t.slug === r.targetEntity)).map(r => ({ field: r.field, target: r.targetEntity })) } } : {}),
    };
  };
  // Home hero: the project's own title, description and a real destination (WhatsApp or the next open screen).
  const number = ir.capabilities.resolved.includes("presentation.contact") ? whatsappNumber(ir.facts.whatsapp) : null;
  const next = ir.screens.find(s => s.access === "public" && s.path !== "/");
  const cta = number ? `<a class="nu-cta" href="${e(`https://wa.me/${number}?text=${encodeURIComponent(content.whatsappMessage ?? "")}`)}" target="_blank" rel="noopener noreferrer">Conversar pelo WhatsApp</a>` : next ? `<a class="nu-cta" href="./${next.id}.html#screen_${next.id}">${e(next.label)}</a>` : "";
  const initial = [...ir.meta.brand.trim()][0] ?? "";
  const hero = (title: string) => `<section class="nu-hero"><div><h1>${e(title)}</h1>${content.description ? `<p class="nu-lead">${e(content.description)}</p>` : ""}${cta}</div><div class="nu-hero-art"${content.cover ? "" : ' aria-hidden="true"'}>${content.cover ? `<img src="${e(content.cover)}" alt="${e(ir.meta.brand)}" fetchpriority="high" decoding="async" referrerpolicy="no-referrer">` : e(initial.toUpperCase())}</div></section>`;
  const screens = ir.screens.map(screen => {
    const protectedScreen = gated(screen);
    const devicePreview = screen.access !== "public" && !protectedScreen;
    const home = screen.path === "/" && screen.access === "public";
    const screenBindings = bindings.filter(b => screen.blocks.includes(b.block));
    const render = (node: CompositionNode): string => {
      if ("block" in node) {
        const block = NATIVE_BLOCKS[node.block];
        return `<section class="nu-block" data-nx-block="${node.block}" aria-labelledby="block_${screen.id}_${node.block}"><h2 id="block_${screen.id}_${node.block}">${e(block.label)}</h2>${block.render({ ir, screen, content, hero: home })}</section>`;
      }
      return `<div class="nu-${node.layout}">${node.children.map(render).join("")}</div>`;
    };
    // A private screen is a gate, never hidden HTML containing private data/forms.
    const freeScreen = synthesis?.screens.find(s => s.id === screen.id);
    const free = !protectedScreen && freeScreen ? renderSynthesis(freeScreen, block => NATIVE_BLOCKS[block].render({ ir, screen, content, hero: false }), id => id === screen.id ? anchor(screen) : `./${id}.html#screen_${id}`) : null;
    const body = protectedScreen ? `<p class="nu-notice">Esta área exige ${screen.access === "owner" ? "acesso do proprietário" : "uma sessão verificada"}. O conteúdo privado não é incluído nesta prévia.</p>` : free?.html ?? render(compositions[screen.id]!);
    const title = screen.path === "/" ? content.title ?? ir.meta.brand : screen.label;
    const description = content.description ?? ir.meta.tagline ?? ir.meta.brand;
    // Private screens never receive the runtime or any content: they stay a gate until accounts are connected.
    const live = !!projectInfo && !protectedScreen;
    const freeIds = new Set(freeScreen?.nodes.flatMap(n => n.binding ? [n.binding] : []) ?? []);
    const freeBindings = synthesis?.bindings.filter(b => freeIds.has(b.id)) ?? [];
    const freeData = free && live ? { bindings: freeBindings, labels: Object.fromEntries(liveEntities.flatMap(en => en.fields.map(f => [`${en.slug}.${f.name}`, `${en.label} · ${f.label}`]))), options: Object.fromEntries(liveEntities.flatMap(en => en.fields.filter(f => f.options?.length).map(f => [`${en.slug}.${f.name}`, f.options]))) } : null;
    const manifest = { ...(freeData ? { synthesis: freeData } : {}), version: UNIVERSAL_COMPILER_VERSION, irVersion: ir.version, mode: live ? "runtime_local" : "compile_only", screen: { id: screen.id, path: screen.path, access: screen.access }, bindings: screenBindings, ...(live ? { project: projectInfo, data: screenData(screen) } : {}) };
    const notice = devicePreview && live ? "Prévia de gestão neste aparelho: o que você registrar fica salvo aqui e qualquer pessoa com este aparelho pode ver. Contas e armazenamento protegido ainda não estão conectados." : live ? "Funciona neste aparelho: o que você registrar fica salvo aqui. Contas, confirmação de pagamento e agenda compartilhada ainda não estão conectadas." : "Prévia estrutural — ações de negócio ainda não conectadas.";
    // Inline-only and no network: the runtime cannot load or send anything.
    const csp = live ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:${content.cover || content.images.length || content.sections.some(s => s.image) || content.catalog.some(i => i.image) ? " https:" : ""}; connect-src 'none'; form-action 'none'; base-uri 'none'">` : "";
    const scripts = live ? `${content.pixKey && screen.blocks.includes("commerce") ? `<script id="nx-universal-pix">${UNIVERSAL_PIX_RUNTIME}</script>` : ""}<script id="nx-universal-runtime">${UNIVERSAL_RUNTIME}</script>${freeData ? `<script id="nx-universal-synthesis">${SYNTHESIS_RUNTIME}</script>` : ""}` : "";
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">${csp}<title>${e(title)} · ${e(ir.meta.brand)}</title><meta name="description" content="${e(description)}"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary"><style id="nx-universal-style">${css}${free ? SYNTHESIS_CSS + free.css : ""}</style></head><body class="nx-universal" data-nu-shell="${design.shell}" data-nu-hero="${design.hero}" data-nu-cards="${design.cards}" data-nu-density="${design.density}" data-nu-catalog="${design.catalog}" data-nu-buttons="${design.buttons}" data-nu-design="${designSignature(design)}"><a class="nu-skip" href="#screen_${screen.id}">Pular para o conteúdo</a><div class="nu-shell"><header class="nu-header"><strong>${e(ir.meta.brand)}</strong>${nav(ir, screen)}</header><main id="screen_${screen.id}">${free ? "" : home ? hero(title) : `<h1>${e(title)}</h1>`}<p class="nu-notice">${notice}</p>${body}</main><footer class="nu-footer">${e(ir.meta.brand)}</footer></div><script type="application/json" id="nx-data">${safeJSON(manifest)}</script>${scripts}</body></html>`;
    return { id: screen.id, path: screen.path, access: screen.access, fileName: `${screen.id}.html`, html, bindings: screenBindings, protected: protectedScreen, devicePreview };
  });
  return { ok: true, project: { version: UNIVERSAL_COMPILER_VERSION, stage: runtime ? "local_runtime" : "compiled_preview", executable: !!runtime, design, tokens, screens, bindings, warnings, ...(commerceProjection ? { commerce: commerceProjection } : {}) } };
}
