/**
 * Etapa 5 — edição pelo chat dos SaaS compilados (puro). O app é função do contrato salvo em #nx-data:
 * a edição muda só nome/cor/tema nesse estado e aplica patches — chave de dados, tabelas e runtime ficam iguais,
 * então cadastros no banco e no aparelho continuam ligados.
 */
import type { ThemeMode } from "../../site-state/palette";
import type { Requirements } from "../structure";
import type { SaasNiche } from "./art-direction";
import type { SemanticContract } from "./semantic-contract";
import { auditCompiledApp, compileVisualCss, resolveTokens, VISUAL_VERSION } from "./visual-compiler";

type Data = { key?: string; brand: string; ent: Requirements["entities"]; routes: Requirements["routes"]; dash?: Requirements["dash"]; tables?: Record<string, string> | null; semantic: SemanticContract; tokens?: { niche?: SaasNiche; primary?: string; mode?: ThemeMode } };
export type CompiledEdit = { html: string; changes: string[]; missing: string[]; renamedTo: string | null };

const DATA_RE = /<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/;
const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const isCompiledApp = (html: string) => html.includes(`data-compiler="${VISUAL_VERSION}"`);

function readCompiled(html: string): Data | null {
  try { const d = JSON.parse(DATA_RE.exec(html)?.[1] ?? "") as Data; return d && d.semantic && Array.isArray(d.ent) ? d : null; } catch { return null; }
}

/** Nome novo pedido no chat ("mude o nome para X", "o app agora se chama X"). */
export function pickAppName(prompt: string): string | null {
  const m = prompt.match(/(?:mud\w*|troc\w*|alter\w*|coloc\w*|deix\w*)\s+(?:o\s+)?(?:nome|t[íi]tulo)\s+(?:d[aoe]\s+(?:sistema|site|app|aplicativo|projeto|marca|empresa|plataforma)\s*)?(?:para|pra|por|como|:)\s*(.{2,60})/i)
    ?? prompt.match(/\b(?:o\s+sistema|o\s+app|a\s+plataforma|o\s+projeto)\s+(?:agora\s+)?(?:vai\s+se\s+chamar|se\s+chama|passa\s+a\s+se\s+chamar)\s+(.{2,60})/i);
  const name = m?.[1]?.split(/\s+e\s+(?:a|o|mud|troc|deix)|[\n;]/i)[0]?.trim().replace(/^["“'«]+|["”'».!]+$/g, "").trim();
  return name || null;
}

export function editCompiledApp(html: string, prompt: string, color: string | null): CompiledEdit {
  const out: CompiledEdit = { html, changes: [], missing: [], renamedTo: null };
  const d = readCompiled(html);
  if (!d) { out.missing.push("não encontrei a estrutura deste sistema nesta versão"); return out; }
  const t = flat(prompt), tokens = { ...(d.tokens ?? {}) };
  let brand = d.brand;
  const name = pickAppName(prompt);
  if (name && name !== d.brand) { brand = name.slice(0, 60); out.renamedTo = brand; out.changes.push(`Nome mudou de "${d.brand}" para "${brand}".`); }
  if (color && /\b(cor|cores|pint\w*|deix\w*|mud\w*|troc\w*|tema|principal|destaque)\b/.test(t)) { tokens.primary = color; out.changes.push(`Cor principal alterada para ${color}.`); }
  const mode: ThemeMode | null = /\b(tema|fundo|modo|visual)\s+(escuro|preto|dark)\b|\bdark mode\b/.test(t) ? "dark" : /\b(tema|fundo|modo|visual)\s+(claro|branco|light)\b/.test(t) ? "light" : null;
  if (mode && mode !== tokens.mode) { tokens.mode = mode; out.changes.push(mode === "dark" ? "Tema escuro aplicado." : "Tema claro aplicado."); }
  if (!out.changes.length) {
    out.missing.push("neste sistema eu ajusto pelo chat o nome, a cor principal e o tema claro/escuro — por exemplo: \"mude o nome para X\", \"cor principal azul\", \"tema escuro\"");
    return out;
  }
  // O conteúdo público já foi validado contra o pedido original; as próprias evidências servem de prova na recompilação.
  const evidence = d.semantic.screens.flatMap((s) => s.blocks.map((b) => b.evidence ?? "")).join("\n");
  const plan = { semantic: d.semantic, requirements: { entities: d.ent, routes: d.routes, dash: d.dash ?? [], ...(d.tables ? { tables: d.tables } : {}) } };
  const visual = compileVisualCss(resolveTokens(evidence, tokens));
  const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
  // Patch-first: não redesenha telas, não remove metadados/ajustes e nunca toca nos scripts executáveis.
  let next = html;
  if (brand !== d.brand) {
    const old = esc(d.brand), value = esc(brand);
    const mark = '<span class="nx-mark">';
    next = next.replace(/<title>[\s\S]*?<\/title>/, `<title>${value}</title>`);
    next = next.split(`<p class="nx-eyebrow">${old}</p>`).join(`<p class="nx-eyebrow">${value}</p>`);
    next = next.split(`${mark}${esc(d.brand.trim().charAt(0).toUpperCase())}</span>`)
      .join(`${mark}${esc(brand.trim().charAt(0).toUpperCase())}</span>`);
    next = next.split(`</span><span>${old}</span></span>`).join(`</span><span>${value}</span></span>`);
    next = next.split(`</span>${old}</a>`).join(`</span>${value}</a>`);
    next = next.split(`© ${old}</footer>`).join(`© ${value}</footer>`);
    next = next.replace(/(<meta (?:name="description"|property="og:title") content=")[^"]*"/g, `$1${value}"`);
  }
  if (tokens.primary !== d.tokens?.primary || tokens.mode !== d.tokens?.mode) {
    next = next.replace(/(<style id="nexora-palette">)[\s\S]*?(<\/style>)/, (_m, a, b) => a + visual.palette + b)
      .replace(/(<style id="nx-visual">)[\s\S]*?(<\/style>)/, (_m, a, b) => a + visual.css + b);
  }
  next = next.replace(DATA_RE, () => `<script type="application/json" id="nx-data">${JSON.stringify({ ...d, brand, tokens }).replace(/</g, "\\u003c")}</script>`);
  if (auditCompiledApp(next, plan, evidence, tokens).length) {
    return { html, changes: [], missing: ["não consegui aplicar com segurança: a combinação deixaria texto sem contraste ou telas quebradas"], renamedTo: null };
  }
  out.html = next;
  return out;
}
