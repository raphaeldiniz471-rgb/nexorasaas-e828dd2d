/**
 * Edição/evolução pelo chat dos SaaS compilados (puro). O app é função do contrato salvo em #nx-data:
 * mudanças estruturais (telas, campos, etapas, indicadores, textos) passam por `evolution.ts` e recompilam o app
 * inteiro; nome/cor/tema/densidade sozinhos viram patch. Chave de dados, tabelas e runtime ficam iguais.
 */
import type { ThemeMode } from "../../site-state/palette";
import type { Requirements } from "../structure";
import type { SaasNiche } from "./art-direction";
import type { SemanticContract } from "./semantic-contract";
import { auditCompiledApp, compileSemanticApp, compileVisualCss, resolveTokens, VISUAL_VERSION, type VisualTokens, type SavedPresentation } from "./visual-compiler";
import { evolveContract, type SchemaEvolution } from "./evolution";
import { validateSemantic } from "./semantic-contract";
import type { CommercialCopy } from "./presentation-ai";
import { guardRequirements } from "./contract-guard";
import { compileSoftwarePackage } from "../universal/software";
import { LAYOUT_STYLE_ID } from "../../site-state/layout";
import { editSynthesis } from "../universal/synthesis-edit";
import { publicHomeId, saasSynthesisIR, withoutOperateScreens } from "../universal/saas-bridge";
import { PALETTE_STYLE_ID } from "../../site-state/palette";

type Data = { software?: Record<string, string>; universal?: { composition: import("../universal/synthesis").UniversalSynthesis }; commercialCopy?: CommercialCopy; presentation?: SavedPresentation; key?: string; brand: string; cover?: string | null; home?: string | null; ent: Requirements["entities"]; routes: Requirements["routes"]; dash?: Requirements["dash"]; tables?: Record<string, string> | null; semantic: SemanticContract; tokens?: { niche?: SaasNiche; primary?: string; mode?: ThemeMode; density?: VisualTokens["density"] } };
/** `schema`: SQL aditivo que o servidor executa nas tabelas do app ANTES de salvar a versão. */
export type CompiledEdit = { html: string; changes: string[]; missing: string[]; renamedTo: string | null; schema: SchemaEvolution | null };

const DATA_RE = /<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/;
const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const isCompiledApp = (html: string) => html.includes(`data-compiler="${VISUAL_VERSION}"`);

/** O pacote-fonte modular é persistido junto do contrato na própria versão HTML; nenhuma tabela nova é necessária. */
export function syncSoftwarePackage(html: string, plan: { semantic: SemanticContract; requirements: Requirements }, prompt: string, brand: string): string {
  const files = compileSoftwarePackage(plan, prompt, brand);
  const match = DATA_RE.exec(html);
  if (!match) throw new Error("SOFTWARE_DATA_MISSING");
  const saved = JSON.parse(match[1] ?? "{}") as Record<string, unknown>;
  const previous = saved["software"] && typeof saved["software"] === "object" ? saved["software"] as Record<string, string> : {};
  // Recompile is deterministic, but unchanged module sources remain byte-for-byte identical; removed modules leave the active package.
  saved["software"] = Object.fromEntries(Object.entries(files).map(([path, source]) => [path, previous[path] === source ? previous[path] : source]));
  return html.replace(DATA_RE, `<script type="application/json" id="nx-data">${JSON.stringify(saved).replace(/</g, "\\u003c")}</script>`);
}

function readCompiled(html: string): Data | null {
  try { const d = JSON.parse(DATA_RE.exec(html)?.[1] ?? "") as Data; return d && d.semantic && Array.isArray(d.ent) ? d : null; } catch { return null; }
}

/** Nome novo pedido no chat ("mude o nome para X", "o app agora se chama X"). */
export function pickAppName(prompt: string): string | null {
  const m = prompt.match(/(?:mud\w*|tro[cq]\w*|alter\w*|colo[cq]\w*|deix\w*)\s+(?:o\s+)?(?:nome|t[íi]tulo)\s+(?:d[aoe]\s+(?:sistema|site|app|aplicativo|projeto|marca|empresa|plataforma)\s*)?(?:para|pra|por|como|:)\s*(.{2,60})/i)
    ?? prompt.match(/\b(?:o\s+sistema|o\s+app|a\s+plataforma|o\s+projeto)\s+(?:agora\s+)?(?:vai\s+se\s+chamar|se\s+chama|passa\s+a\s+se\s+chamar)\s+(.{2,60})/i);
  const name = m?.[1]?.split(/\s+e\s+(?:a|o|mud|troc|deix)|[\n;]/i)[0]?.trim().replace(/^["“'«]+|["”'».!]+$/g, "").trim();
  return name || null;
}

export const CAPABILITIES = "neste sistema eu ajusto pelo chat: telas (\"adicione a tela Fornecedores com Nome, CNPJ e Telefone\", \"remova a tela X\", \"renomeie X para Y\", \"coloque X como primeira\", \"abra direto em X\"), visualização (\"mostre X em Kanban, linha do tempo, master-detail, tabela, cartões, calendário ou PDV\"), campos (\"adicione o campo Convênio (opções: Unimed, Particular) em Pacientes\", \"remova o campo X\", \"deixe o campo X obrigatório\", \"renomeie o campo X para Y\"), etapas (\"etapas de X: A, B, C\"), painel (\"adicione um indicador de faturamento\"), textos (\"mude o slogan da apresentação para ...\"), além de nome, cor principal, tema claro/escuro e densidade";

/** Recompilar não pode perder o que foi acrescentado fora do compilador (ponte de API, estilos do dono). */
function preserveExtras(prev: string, next: string): string {
  const head = /<head>([\s\S]*?)<\/head>/.exec(prev)?.[1] ?? "";
  const own = new Set([PALETTE_STYLE_ID, LAYOUT_STYLE_ID, "nx-visual", "nx-universal-bridge"]);
  const extras = [...head.matchAll(/<meta name="nx-app"[^>]*>|<style id="([^"]+)">[\s\S]*?<\/style>/g)].filter((m) => !m[1] || !own.has(m[1])).map((m) => m[0]);
  return extras.length ? next.replace("</head>", extras.join("") + "</head>") : next;
}

export function editCompiledApp(html: string, prompt: string, color: string | null | ((text: string) => string | null)): CompiledEdit {
  const out: CompiledEdit = { html, changes: [], missing: [], renamedTo: null, schema: null };
  const d = readCompiled(html);
  if (!d) { out.missing.push("não encontrei a estrutura deste sistema nesta versão"); return out; }
  let synthesis = d.universal?.composition, synthesisChanged = false;
  const rename = prompt.match(/(?:mude|altere|troque|renomeie)\s+(?:o\s+)?(?:t[ií]tulo|nome)\s+(?:do\s+gr[aá]fico|do\s+indicador|da\s+m[eé]trica)\s+["“]([^"”]+)["”]\s+para\s+["“]([^"”]+)["”]/i);
  if (rename && synthesis) {
    const matches = synthesis.bindings.filter(b => flat(b.label) === flat(rename[1] ?? ""));
    if (matches.length === 1 && (rename[2]?.trim().length ?? 0) <= 200) {
      synthesis = JSON.parse(JSON.stringify(synthesis)) as typeof synthesis;
      const changed = synthesis!.bindings.find(b => b.id === matches[0]?.id)!;
      changed.label = rename[2]!.trim(); synthesisChanged = true;
      out.changes.push(`Título alterado para "${changed.label}".`);
    } else out.missing.push("não encontrei um único indicador com esse título");
  }
  let structuralPrompt = prompt;
  if (synthesis && !rename) {
    // Peças do painel composto: tratadas aqui, sem IA; o que não for do painel segue para a edição estrutural.
    try {
      const piece = editSynthesis(synthesis, saasSynthesisIR({ semantic: d.semantic, requirements: { entities: d.ent, routes: d.routes, dash: d.dash ?? [], ...(d.tables ? { tables: d.tables } : {}) } }, d.brand, prompt), prompt);
      if (piece.changes.length) { synthesis = piece.synthesis; synthesisChanged = true; }
      out.changes.push(...piece.changes); out.missing.push(...piece.missing); structuralPrompt = piece.rest;
    } catch { /* contrato antigo: segue só com a edição estrutural */ }
  }
  const evo = evolveContract({ ent: d.ent, routes: d.routes, dash: d.dash ?? [], tables: d.tables ?? null, semantic: d.semantic, home: d.home ?? null }, structuralPrompt);
  out.missing.push(...evo.missing);
  out.changes.push(...evo.changes);
  // Nome/cor/tema/densidade só nas frases que não eram operação estrutural (evita "Status Azul" virar cor).
  const rest = evo.rest, t = flat(rest), tokens = { ...(d.tokens ?? {}) };
  let brand = d.brand;
  const name = rest ? pickAppName(rest) : null;
  if (name && name !== d.brand) { brand = name.slice(0, 60); out.renamedTo = brand; out.changes.push(`Nome mudou de "${d.brand}" para "${brand}".`); }
  const picked = typeof color === "function" ? (rest ? color(rest) : null) : color;
  if (picked && /\b(cor|cores|pint\w*|deix\w*|mud\w*|tro[cq]\w*|tema|principal|destaque)\b/.test(t)) { tokens.primary = picked; out.changes.push(`Cor principal alterada para ${picked}.`); }
  const mode: ThemeMode | null = /\b(tema|fundo|modo|visual)\s+(escuro|preto|dark)\b|\bdark mode\b/.test(t) ? "dark" : /\b(tema|fundo|modo|visual)\s+(claro|branco|light)\b/.test(t) ? "light" : null;
  if (mode && mode !== tokens.mode) { tokens.mode = mode; out.changes.push(mode === "dark" ? "Tema escuro aplicado." : "Tema claro aplicado."); }
  const density = /\b(compact[ao]|dens[ao]|enxut[ao])\b/.test(t) ? "compact" : /\b(espacad[ao]|confortavel|arejad[ao])\b/.test(t) ? "comfortable" : null;
  if (density && density !== tokens.density) { tokens.density = density; out.changes.push(density === "compact" ? "Interface mais compacta aplicada." : "Interface mais espaçada aplicada."); }
  if (!out.changes.length) {
    if (!out.missing.length) out.missing.push(CAPABILITIES);
    return out;
  }
  const refuse = (why: string): CompiledEdit => ({ html, changes: [], missing: [...evo.missing, why], renamedTo: null, schema: null });
  const st = evo.state;
  // O conteúdo público já foi validado contra o pedido; as evidências (antigas + as do chat) provam cada texto.
  const evidence = [...new Set([
    ...(st.semantic.business?.requirements.map((r) => r.evidence) ?? []),
    ...st.semantic.screens.flatMap((s) => s.blocks.map((b) => b.evidence ?? "")),
  ].filter(Boolean))].join("\n");
  const plan = { semantic: st.semantic, requirements: { entities: st.ent, routes: st.routes, dash: st.dash, ...(st.tables ? { tables: st.tables } : {}) } };
  if (synthesis) {
    // Composed sales page: a rename follows into its copy; an owner text edit wins, so that page returns to the owner's blocks.
    const homeId = publicHomeId({ semantic: d.semantic, requirements: plan.requirements }), was = d.semantic.screens.find((x) => x.id.replace(/-/g, "_") === homeId), now = st.semantic.screens.find((x) => x.id === was?.id);
    if (homeId && synthesis.screens.some((x) => x.id === homeId)) {
      if (JSON.stringify(was?.blocks) !== JSON.stringify(now?.blocks)) { const screens = synthesis.screens.filter((x) => x.id !== homeId); synthesis = screens.length ? { ...synthesis, screens } : undefined; synthesisChanged = true; }
      else if (brand !== d.brand) { const old = d.brand; synthesis = { ...synthesis, screens: synthesis.screens.map((x) => x.id !== homeId ? x : { ...x, nodes: x.nodes.map((n) => n.text?.includes(old) ? { ...n, text: n.text.split(old).join(brand) } : n) }) }; synthesisChanged = true; }
    }
  }
  if (synthesis?.shell && (brand !== d.brand || evo.structural)) {
    synthesis = { ...synthesis, shell: { ...synthesis.shell, nodes: synthesis.shell.nodes.map(n => ({ ...n, text: n.target ? st.semantic.screens.find(sc => sc.id.replace(/-/g, "_") === n.target)?.label ?? n.text : n.text === d.brand ? brand : n.text })) } };
    synthesisChanged = true;
  }
  let next = html;
  if (evo.structural || synthesisChanged) {
    const guard = guardRequirements(plan.requirements);
    if (!guard.ok) return refuse(`não apliquei para não quebrar o sistema (${guard.issues.map((i) => i.where).slice(0, 3).join(", ")})`);
    const issues = validateSemantic(st.semantic, plan.requirements, evidence);
    if (issues.length) return refuse(`não apliquei para não quebrar o sistema (${issues.slice(0, 3).join("; ")})`);
    const view = synthesis, build = (synthesis: typeof view | null) => compileSemanticApp({ brand, prompt: evidence, plan, ...(synthesis ? { synthesis } : {}), ...(d.commercialCopy ? { commercialCopy: d.commercialCopy } : {}), ...(d.presentation ? { presentation: d.presentation } : {}), ...(d.key ? { key: d.key } : {}), cover: d.cover ?? null, home: st.home, tokens });
    // A structural change may invalidate a composed working screen: those return to the native screen instead of refusing the edit.
    const fresh = build(view) ?? (view ? build(withoutOperateScreens(view, plan, brand, evidence)) : null);
    if (!fresh) return refuse("não consegui montar as telas com segurança");
    next = preserveExtras(html, fresh);
    if (d.universal?.composition.shell && !next.includes('class="nu-shell"')) out.missing.push("O menu voltou à navegação nativa porque a alteração mudou as telas; os registros e as demais composições foram preservados.");
  } else {
    const visual = compileVisualCss(resolveTokens(evidence, tokens));
    const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
    // Patch-first: não redesenha telas, não remove metadados/ajustes e nunca toca nos scripts executáveis.
    if (brand !== d.brand) {
      const old = esc(d.brand), value = esc(brand);
      const mark = '<span class="nx-mark">';
      next = next.replace(/<title>[\s\S]*?<\/title>/, `<title>${value}</title>`);
      next = next.replace(/<(h1|h2|span) data-nx-brand>[\s\S]*?<\/\1>/g, (_match, tag) => `<${tag} data-nx-brand>${value}</${tag}>`);
      next = next.split(`<p class="nx-eyebrow">${old}</p>`).join(`<p class="nx-eyebrow">${value}</p>`);
      next = next.split(`${mark}${esc(d.brand.trim().charAt(0).toUpperCase())}</span>`)
        .join(`${mark}${esc(brand.trim().charAt(0).toUpperCase())}</span>`);
      next = next.split(`</span><span>${old}</span></span>`).join(`</span><span>${value}</span></span>`);
      next = next.split(`</span>${old}</a>`).join(`</span>${value}</a>`);
      next = next.split(`© ${old}</footer>`).join(`© ${value}</footer>`);
      next = next.replace(/(<meta (?:name="description"|property="og:title") content=")[^"]*"/g, `$1${value}"`);
    }
    if (tokens.primary !== d.tokens?.primary || tokens.mode !== d.tokens?.mode || tokens.density !== d.tokens?.density) {
      next = next.replace(/(<style id="nexora-palette">)[\s\S]*?(<\/style>)/, (_m, a, b) => a + visual.palette + b)
        .replace(/(<style id="nx-visual">)[\s\S]*?(<\/style>)/, (_m, a, b) => a + visual.css + b);
    }
    next = next.replace(DATA_RE, () => `<script type="application/json" id="nx-data">${JSON.stringify({ ...d, brand, tokens }).replace(/</g, "\\u003c")}</script>`);
  }
  if (auditCompiledApp(next, plan, evidence, tokens).length) return refuse("não consegui aplicar com segurança: a combinação deixaria texto sem contraste ou telas quebradas");
  try { next = syncSoftwarePackage(next, plan, evidence, brand); }
  catch { return refuse("não consegui sincronizar o pacote modular validado; a versão anterior foi preservada"); }
  return { ...out, html: next, schema: evo.structural ? evo.schema : null };
}
