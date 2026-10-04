/**
 * NEXORA — SITE CHAT EDIT ENGINE (migração do "Editor do Site" para o chat).
 *
 * A pessoa descreve em linguagem natural o que quer mudar; o motor:
 *  1) planeja operações CIRÚRGICAS (nunca regenera o site),
 *  2) aplica de forma determinística em string (sem DOM, worker-safe),
 *  3) BLINDA com validações estruturais (antes/depois),
 *  4) grava uma nova versão e sinaliza que precisa publicar para o link atualizar.
 */

import {
  applyAdvancedOp,
  fontCss,
  listImages,
  type AdvancedOp,
  type SectionKind,
} from "./site-chat-edit-advanced.server";
import { applyContact, parseContactIntent, type ContactIntent } from "./nexora-edit/contact.server";
import { applyCanonicalPalette, resolveProjectPalette, relativeLuminance, type PaletteLayer } from "./site-state/palette";
import { detectColorIntent } from "./color-intent";


export type EditContext = { name?: string; images?: string[]; paletteLayer?: PaletteLayer };

export type EditOp =
  | { op: "replace_text"; find: string; replace: string; all?: boolean; caseInsensitive?: boolean }
  | { op: "replace_html"; find: string; replace: string; all?: boolean }
  | { op: "replace_color"; from: string; to: string }
  | { op: "add_css"; css: string }
  | { op: "remove_block"; find: string }
  | { op: "rename_site"; find?: string; replace: string }
  | { op: "set_contact"; contact: ContactIntent }
  | { op: "set_palette"; layer: PaletteLayer }
  | AdvancedOp;


const ADVANCED_OPS = new Set<string>([
  "replace_image",
  "add_section",
  "duplicate_block",
  "move_block",
  "set_attr",
  "improve_text",
]);

/** Operações que legitimamente aumentam o site (não são "drift"). */
const ADDITIVE_OPS = new Set<string>(["add_section", "duplicate_block", "move_block", "replace_image", "set_contact"]);


export type OpResult = {
  op: EditOp["op"];
  ok: boolean;
  detail: string;
  occurrences?: number;
};

export type ApplyOutcome = {
  html: string;
  results: OpResult[];
  applied: number;
  changedChars: number;
};

export class SiteEditError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const FORBIDDEN_IN_REPLACEMENT =
  /<\s*script\b|<\s*iframe\b|on(?:click|load|error|mouseover)\s*=|javascript\s*:/i;

const CSS_STYLE_MARK = 'data-nx-chat-edit="1"';

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Busca tolerante: o texto pedido raramente casa byte a byte com o HTML
 * (espaços duplos, quebras de linha, &nbsp;, tags inline no meio, acentos
 * digitados diferente e trechos entre colchetes tipo "[Nome da barbearia]").
 * Gera um regex que reconhece o mesmo texto visível.
 */
function fuzzyTextRegex(find: string, flags: string): RegExp | null {
  const cleaned = find.trim();
  if (cleaned.length < 3) return null;
  // Placeholders entre colchetes viram curinga de texto visível.
  const parts = cleaned.split(/\[[^\]]*\]/g);
  const pattern = parts
    .map((part) =>
      part
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => escapeRegExp(w).replace(/&/g, "(?:&|&amp;)"))
        .join("(?:\\s|&nbsp;|<[^>]+>)+"),
    )
    .filter(Boolean)
    .join("[^<]{0,80}");
  if (!pattern) return null;
  try {
    return new RegExp(pattern, flags);
  } catch {
    return null;
  }
}


function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let i = haystack.indexOf(needle);
  while (i !== -1) {
    count += 1;
    i = haystack.indexOf(needle, i + needle.length);
  }
  return count;
}

/** Normaliza cor para comparação (#abc → #aabbcc, lowercase). */
export function normalizeColor(value: string): string {
  const v = value.trim().toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(v);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  return v;
}

const TAGS_TO_TRACK = ["html", "head", "body", "section", "header", "footer", "form", "script", "style"];

type Fingerprint = { tags: Record<string, number>; length: number };

export function fingerprint(html: string): Fingerprint {
  const tags: Record<string, number> = {};
  for (const t of TAGS_TO_TRACK) {
    tags[t] = (html.match(new RegExp(`<${t}\\b`, "gi")) ?? []).length;
  }
  return { tags, length: html.length };
}

/** Blindagem estrutural: o HTML editado ainda é um documento íntegro? */
export function validateStructure(before: string, after: string, ops: EditOp[]): void {
  if (after.length < 100) throw new SiteEditError("HTML_TOO_SMALL", "Resultado da edição ficou inválido.");
  if (after.length > 500000) throw new SiteEditError("HTML_TOO_LARGE", "Resultado da edição ficou grande demais.");
  if (!/<body[\s>]/i.test(after) || !/<\/body>/i.test(after)) {
    throw new SiteEditError("BODY_LOST", "A edição quebraria a estrutura do site (body).");
  }
  if (!/<html[\s>]/i.test(after)) {
    throw new SiteEditError("HTML_LOST", "A edição quebraria a estrutura do site (html).");
  }

  const a = fingerprint(before);
  const b = fingerprint(after);

  if (b.tags["script"]! > a.tags["script"]!) {
    throw new SiteEditError("SCRIPT_INJECTION", "Edição bloqueada: tentou inserir script no site.");
  }
  for (const t of ["html", "head", "body"]) {
    if (a.tags[t] !== b.tags[t]) {
      throw new SiteEditError("STRUCTURE_DRIFT", `A edição alteraria a estrutura base (<${t}>).`);
    }
  }

  const removalRequested = ops.some((o) => o.op === "remove_block");
  const additiveRequested = ops.some((o) => ADDITIVE_OPS.has(o.op));
  const diff = Math.abs(b.length - a.length);
  const delta = diff / Math.max(1, a.length);
  const maxDelta = removalRequested || additiveRequested ? 0.6 : 0.3;
  // Tolerância absoluta: acréscimos nativos (seções, CSS, imagens) em sites pequenos
  // não podem ser barrados só porque o site ainda é curto.
  const absoluteAllowance = additiveRequested ? 30000 : 6000;
  if (delta > maxDelta && diff > absoluteAllowance) {
    throw new SiteEditError(
      "CHANGE_TOO_BROAD",
      "A alteração afetaria uma parte grande demais do site. Descreva o pedido de forma mais específica.",
    );
  }

  if (!removalRequested && !additiveRequested) {
    for (const t of ["section", "header", "footer", "form"]) {
      if (b.tags[t]! < a.tags[t]!) {
        throw new SiteEditError("STRUCTURE_DRIFT", `A edição removeria blocos (<${t}>) sem você ter pedido.`);
      }
    }
  }

}

function injectCss(html: string, css: string): string {
  const clean = css.trim();
  const styleTag = `<style ${CSS_STYLE_MARK}>${clean}</style>`;
  const existing = new RegExp(`<style ${CSS_STYLE_MARK}>([\\s\\S]*?)<\\/style>`, "i");
  const found = existing.exec(html);
  if (found) {
    return html.replace(existing, `<style ${CSS_STYLE_MARK}>${found[1]}\n${clean}</style>`);
  }
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, `${styleTag}</head>`);
  return html.replace(/<body([^>]*)>/i, `<body$1>${styleTag}`);
}

/** Remove o elemento de bloco mais próximo que contenha `find`. */
function removeBlock(html: string, find: string): { html: string; ok: boolean; detail: string } {
  const idx = html.indexOf(find);
  if (idx === -1) return { html, ok: false, detail: `Trecho não encontrado: "${find.slice(0, 60)}"` };
  const BLOCK = ["section", "article", "footer", "header", "aside", "nav", "div", "li"];
  for (const tag of BLOCK) {
    const openRe = new RegExp(`<${tag}\\b`, "gi");
    let m: RegExpExecArray | null;
    let start = -1;
    while ((m = openRe.exec(html)) !== null) {
      if (m.index <= idx) start = m.index;
      else break;
    }
    if (start === -1) continue;
    // Varredura balanceada a partir de `start`.
    const scan = new RegExp(`<${tag}\\b|<\\/${tag}\\s*>`, "gi");
    scan.lastIndex = start;
    let depth = 0;
    let end = -1;
    let t: RegExpExecArray | null;
    while ((t = scan.exec(html)) !== null) {
      if (t[0].startsWith("</")) {
        depth -= 1;
        if (depth === 0) {
          end = t.index + t[0].length;
          break;
        }
      } else depth += 1;
    }
    if (end > idx) {
      return { html: html.slice(0, start) + html.slice(end), ok: true, detail: `Bloco <${tag}> removido` };
    }
  }
  return { html, ok: false, detail: "Não localizei um bloco seguro para remover" };
}

/**
 * Renomeação global do site: nunca falha por "não encontrei o texto".
 * Troca todas as ocorrências do nome antigo (quando existir) e, de qualquer
 * forma, garante o novo nome no <title>, nas metas sociais e na marca do topo.
 */
function renameSite(
  html: string,
  oldName: string,
  newName: string,
): { html: string; ok: boolean; detail: string; count: number } {
  const next = newName.trim();
  if (next.length < 2 || /[<>]/.test(next)) {
    return { html, ok: false, detail: "Nome inválido", count: 0 };
  }
  let out = html;
  let count = 0;

  const prev = oldName.trim();
  if (prev.length >= 2 && prev.toLowerCase() !== next.toLowerCase()) {
    const re = new RegExp(escapeRegExp(prev), "gi");
    const hits = (out.match(re) ?? []).length;
    if (hits > 0) {
      out = out.replace(re, next);
      count += hits;
    } else {
      const fuzzy = fuzzyTextRegex(prev, "gi");
      const fhits = fuzzy ? (out.match(new RegExp(fuzzy.source, "gi")) ?? []).length : 0;
      if (fuzzy && fhits > 0) {
        out = out.replace(fuzzy, next);
        count += fhits;
      }
    }
  }

  // <title> sempre reflete o novo nome (mantendo o complemento após | - –).
  out = out.replace(/<title([^>]*)>([\s\S]*?)<\/title>/i, (_full, attrs: string, inner: string) => {
    if (inner.toLowerCase().includes(next.toLowerCase())) return `<title${attrs}>${inner}</title>`;
    count += 1;
    const rest = inner.split(/[|—–]/).slice(1).join("|").trim();
    return `<title${attrs}>${rest ? `${next} | ${rest}` : next}</title>`;
  });

  // Metas sociais.
  out = out.replace(
    /(<meta[^>]*(?:property|name)\s*=\s*["'](?:og:title|og:site_name|twitter:title)["'][^>]*content\s*=\s*["'])([^"']*)(["'])/gi,
    (_f, head: string, content: string, tail: string) => {
      if (content.toLowerCase().includes(next.toLowerCase())) return `${head}${content}${tail}`;
      count += 1;
      return `${head}${next}${tail}`;
    },
  );

  // Marca no topo, quando ainda não tiver o novo nome.
  const headerMatch = /<header\b[\s\S]*?<\/header>/i.exec(out);
  if (headerMatch && !headerMatch[0].toLowerCase().includes(next.toLowerCase())) {
    const header = headerMatch[0];
    const brandRe = /(<(h1|h2|a|span|div)\b[^>]*>)([^<]{2,40})(<\/\2>)/i;
    const bm = brandRe.exec(header);
    if (bm && !/^(menu|in[ií]cio|home|contato|agendar)$/i.test(bm[3]!.trim())) {
      const updated = header.replace(brandRe, `$1${next}$4`);
      out = out.replace(header, updated);
      count += 1;
    }
  }

  if (count === 0) return { html: out, ok: false, detail: "O site já usa esse nome", count: 0 };
  return { html: out, ok: true, detail: `Nome do site atualizado para ${next}`, count };
}

/** Aplica operações de forma determinística. Nunca lança por operação inválida. */
export function applyOps(html: string, ops: EditOp[], ctx: EditContext = {}): ApplyOutcome {
  let out = html;
  const results: OpResult[] = [];

  for (const op of ops) {
    try {
      if (op.op === "replace_text" || op.op === "replace_html") {
        const find = op.find ?? "";
        const replace = op.replace ?? "";
        if (find.length < 2) {
          results.push({ op: op.op, ok: false, detail: "Trecho de busca muito curto" });
          continue;
        }
        if (FORBIDDEN_IN_REPLACEMENT.test(replace)) {
          results.push({ op: op.op, ok: false, detail: "Conteúdo de substituição bloqueado por segurança" });
          continue;
        }
        if (op.op === "replace_text" && /[<>]/.test(replace)) {
          results.push({ op: op.op, ok: false, detail: "Texto de substituição não pode conter tags" });
          continue;
        }
        let matcher = op.op === "replace_text" && op.caseInsensitive
          ? new RegExp(escapeRegExp(find), op.all ? "gi" : "i")
          : null;
        let occurrences = matcher
          ? (out.match(new RegExp(matcher.source, "gi")) ?? []).length
          : countOccurrences(out, find);

        // Fallback tolerante quando o trecho literal não existe no HTML.
        if (occurrences === 0) {
          const fuzzy = fuzzyTextRegex(find, op.all ? "gi" : "i");
          const count = fuzzy ? (out.match(new RegExp(fuzzy.source, "gi")) ?? []).length : 0;
          if (fuzzy && count > 0) {
            matcher = fuzzy;
            occurrences = count;
          }
        }

        if (occurrences === 0) {
          results.push({ op: op.op, ok: false, detail: `Não encontrei "${find.slice(0, 60)}" no site` });
          continue;
        }
        if (occurrences > 1 && !op.all) {
          out = matcher ? out.replace(matcher, replace) : out.replace(find, replace);
          results.push({ op: op.op, ok: true, detail: `1ª de ${occurrences} ocorrências atualizada`, occurrences: 1 });
          continue;
        }
        out = matcher
          ? out.replace(matcher, replace)
          : op.all
            ? out.replace(new RegExp(escapeRegExp(find), "g"), replace)
            : out.replace(find, replace);
        results.push({ op: op.op, ok: true, detail: `Conteúdo atualizado`, occurrences: op.all ? occurrences : 1 });
        continue;

      }

      if (op.op === "replace_color") {
        const from = normalizeColor(op.from ?? "");
        const to = normalizeColor(op.to ?? "");
        if (!/^#[0-9a-f]{6}$/.test(from) || !/^(#[0-9a-f]{6}|[a-z]{3,20})$/.test(to)) {
          results.push({ op: op.op, ok: false, detail: "Cores inválidas" });
          continue;
        }
        const short = `#${from[1]}${from[3]}${from[5]}`;
        const isShortEquivalent = normalizeColor(short) === from;
        const re = new RegExp(
          isShortEquivalent ? `${escapeRegExp(from)}|${escapeRegExp(short)}` : escapeRegExp(from),
          "gi",
        );
        const count = (out.match(re) ?? []).length;
        if (count === 0) {
          results.push({ op: op.op, ok: false, detail: `Cor ${from} não existe no site` });
          continue;
        }
        out = out.replace(re, to);
        results.push({ op: op.op, ok: true, detail: `${count} usos de ${from} → ${to}`, occurrences: count });
        continue;
      }

      if (op.op === "add_css") {
        const css = (op.css ?? "").trim();
        if (!css || css.length > 4000 || /[<>]/.test(css) || /@import/i.test(css)) {
          results.push({ op: op.op, ok: false, detail: "CSS inválido ou bloqueado" });
          continue;
        }
        out = injectCss(out, css);
        results.push({ op: op.op, ok: true, detail: "Estilo aplicado" });
        continue;
      }

      if (op.op === "remove_block") {
        const r = removeBlock(out, op.find ?? "");
        out = r.html;
        results.push({ op: op.op, ok: r.ok, detail: r.detail });
        continue;
      }

      if (op.op === "rename_site") {
        const r = renameSite(out, op.find ?? "", op.replace ?? "");
        out = r.html;
        results.push({ op: op.op, ok: r.ok, detail: r.detail, occurrences: r.count });
        continue;
      }

      if (op.op === "set_palette") {
        // MUTATE_TOKENS: altera só os tokens canônicos; HTML/textos/layout intactos.
        const base: PaletteLayer = { ...(ctx.paletteLayer ?? {}) };
        if (op.layer.theme_mode && !op.layer.background_color) delete base.background_color;
        if (op.layer.primary_color && !op.layer.accent_color) delete base.accent_color;
        const merged = resolveProjectPalette({ userOverrides: { ...base, ...op.layer } });
        op.layer = merged.layer;
        out = applyCanonicalPalette(out, merged.palette);
        results.push({ op: op.op, ok: true, detail: `Tema atualizado (${merged.palette.primary}, ${merged.palette.mode === "dark" ? "escuro" : "claro"})` });
        continue;
      }

      if (op.op === "set_contact") {
        const r = applyContact(out, op.contact);
        out = r.html;
        results.push({ op: op.op, ok: r.ok, detail: r.detail, occurrences: r.changes });
        continue;
      }


      if (ADVANCED_OPS.has(op.op)) {
        const r = applyAdvancedOp(out, op as AdvancedOp, ctx);
        out = r.html;
        results.push({ op: op.op, ok: r.ok, detail: r.detail });
        continue;
      }

      results.push({ op: (op as EditOp).op, ok: false, detail: "Operação não suportada" });

    } catch (e) {
      results.push({ op: op.op, ok: false, detail: (e as Error).message });
    }
  }

  return {
    html: out,
    results,
    applied: results.filter((r) => r.ok).length,
    changedChars: Math.abs(out.length - html.length),
  };
}

/* ------------------- PLANEJAMENTO DETERMINÍSTICO (SEM IA) ------------------- */

export const NAMED_COLORS: Record<string, string> = {
  vermelho: "#ef4444",
  vermelha: "#ef4444",
  azul: "#3b82f6",
  "azul escuro": "#1e3a8a",
  "azul claro": "#60a5fa",
  verde: "#22c55e",
  "verde escuro": "#166534",
  amarelo: "#eab308",
  amarela: "#eab308",
  laranja: "#f97316",
  roxo: "#8b5cf6",
  roxa: "#8b5cf6",
  lilas: "#c4b5fd",
  violeta: "#7c3aed",
  rosa: "#ec4899",
  preto: "#000000",
  preta: "#000000",
  branco: "#ffffff",
  branca: "#ffffff",
  cinza: "#6b7280",
  "cinza claro": "#d1d5db",
  "cinza escuro": "#374151",
  dourado: "#d4af37",
  dourada: "#d4af37",
  prata: "#c0c0c0",
  bege: "#e8dcc8",
  creme: "#f5f0e1",
  turquesa: "#14b8a6",
  ciano: "#06b6d4",
  marrom: "#7c4a2d",
  vinho: "#7f1d1d",
  bordo: "#800020",
  salmao: "#fa8072",
  coral: "#ff7f50",
  navy: "#0b1f3a",
};

/** Alvos reconhecidos → seletor CSS + tags equivalentes (para achar texto no HTML). */
const TARGETS: Record<string, { selector: string; tags?: string[] }> = {
  "titulo principal": { selector: "h1", tags: ["h1"] },
  "titulo": { selector: "h1, h2", tags: ["h1", "h2"] },
  "titulos": { selector: "h1, h2, h3", tags: ["h1", "h2", "h3"] },
  "subtitulo": { selector: "h2, h3, .subtitle", tags: ["h2", "h3"] },
  "subtitulos": { selector: "h2, h3, .subtitle", tags: ["h2", "h3"] },
  "botao": { selector: "button, .btn, a[class*=btn]" },
  "botoes": { selector: "button, .btn, a[class*=btn]" },
  "menu": { selector: "nav, nav a, header nav" },
  "cabecalho": { selector: "header" },
  "topo": { selector: "header" },
  "rodape": { selector: "footer, footer *" },
  "texto": { selector: "p", tags: ["p"] },
  "textos": { selector: "p", tags: ["p"] },
  "paragrafo": { selector: "p", tags: ["p"] },
  "paragrafos": { selector: "p", tags: ["p"] },
  "link": { selector: "a" },
  "links": { selector: "a" },
  "preco": { selector: ".price, .preco, [class*=price], [class*=preco]" },
  "precos": { selector: ".price, .preco, [class*=price], [class*=preco]" },
  "card": { selector: ".card, [class*=card]" },
  "cards": { selector: ".card, [class*=card]" },
  "icone": { selector: "svg, .icon, [class*=icon]" },
  "icones": { selector: "svg, .icon, [class*=icon]" },
  "depoimento": { selector: "[class*=testimonial], [class*=depoimento]" },
  "depoimentos": { selector: "[class*=testimonial], [class*=depoimento]" },
  "formulario": { selector: "form, form input, form textarea" },
  "whatsapp": { selector: "[class*=whats], a[href*=wa.me]" },
  "secao": { selector: "section" },
  "secoes": { selector: "section" },
  "fundo": { selector: "body" },
  "site": { selector: "body" },
  "pagina": { selector: "body" },
};

/** Remove acentos e normaliza espaços — a heurística nunca depende de acentuação. */
function deburr(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function findColor(prompt: string, flat: string): string | null {
  const hex = /#([0-9a-f]{3}|[0-9a-f]{6})\b/i.exec(prompt)?.[0];
  if (hex) return normalizeColor(hex);
  const rgb = /rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*[\d.]+\s*)?\)/i.exec(prompt)?.[0];
  if (rgb) return rgb.toLowerCase();
  // nomes compostos primeiro ("azul escuro" antes de "azul")
  const keys = Object.keys(NAMED_COLORS).sort((a, b) => b.length - a.length);
  const key = keys.find((k) => flat.includes(k));
  return key ? NAMED_COLORS[key]! : null;
}

/** Luminância relativa aproximada (0 = preto, 1 = branco). */
function luminance(color: string): number {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  let r = 255, g = 255, b = 255;
  if (hex) {
    const v = hex[1]!.length === 3 ? hex[1]!.split("").map((c) => c + c).join("") : hex[1]!;
    r = parseInt(v.slice(0, 2), 16); g = parseInt(v.slice(2, 4), 16); b = parseInt(v.slice(4, 6), 16);
  } else {
    const m = /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i.exec(color);
    if (m) { r = +m[1]!; g = +m[2]!; b = +m[3]!; }
  }
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/**
 * Fundo do SITE INTEIRO. Trocar só `body` não muda nada visualmente porque
 * header/main/section/footer/cards têm background próprio: aqui o fundo é
 * aplicado na página, os blocos ficam transparentes e o texto ganha contraste.
 */
export function pageBackgroundCss(color: string): string {
  const dark = luminance(color) < 0.5;
  const fg = dark ? "#F8FAFC" : "#0F172A";
  const muted = dark ? "rgba(248,250,252,.72)" : "rgba(15,23,42,.72)";
  const surface = dark ? "rgba(255,255,255,.06)" : "rgba(15,23,42,.04)";
  const border = dark ? "rgba(255,255,255,.14)" : "rgba(15,23,42,.12)";
  return [
    `html,body{background:${color} !important;background-image:none !important;color:${fg} !important;}`,
    `body header,body main,body footer,body nav,body section,body article,body aside,body [class*="section"],body [class*="container"],body [class*="wrapper"],body [class*="hero"]{background-color:transparent !important;background-image:none !important;}`,
    `body h1,body h2,body h3,body h4,body h5,body h6,body li,body strong,body label,body th,body td{color:${fg} !important;}`,
    `body p,body small,body figcaption,body [class*="muted"],body [class*="subtitle"]{color:${muted} !important;}`,
    `body .card,body [class*="card"],body [class*="panel"],body [class*="box"]{background-color:${surface} !important;border-color:${border} !important;}`,
    `body a:not([class*="btn"]):not([class*="button"]){color:${fg} !important;}`,
  ].join("");
}


function findTarget(flat: string): { key: string; selector: string; tags?: string[] } | null {
  const keys = Object.keys(TARGETS).sort((a, b) => b.length - a.length);
  const key = keys.find((k) => new RegExp(`(^|[^a-z])${k}([^a-z]|$)`).test(flat));
  return key ? { key, ...TARGETS[key]! } : null;
}

/** Extrai pares de textos entre aspas (retas, curvas ou simples). */
function quoted(prompt: string): string[] {
  const out: string[] = [];
  const re = /["“”']([^"“”']{2,200})["“”']/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(prompt)) !== null) out.push(m[1]!.trim());
  return out.filter(Boolean);
}

/** Primeiro texto visível de uma tag no HTML (usado para "mude o título para X"). */
function firstTagText(html: string, tags: string[]): string | null {
  for (const tag of tags) {
    const m = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]{2,300}?)<\\/${tag}>`, "i").exec(html);
    const text = m?.[1]?.replace(/<[^>]+>/g, "").trim();
    if (text && text.length >= 2 && !/[<>]/.test(text)) return text;
  }
  return null;
}

const SIZE_STEPS: Record<string, number> = {
  "bem maior": 1.4,
  "muito maior": 1.4,
  "maior": 1.18,
  "aument": 1.18,
  "bem menor": 0.7,
  "muito menor": 0.7,
  "menor": 0.86,
  "diminu": 0.86,
  "reduz": 0.86,
};

/** Verbos de alteração em português (troque/troca, mude/muda, coloque, deixe…). */
const CHANGE_VERB = /\b(troc|troq|mud|substitu|renome|alter|corrig|escrev|coloc|coloq|deix|pinta|pintar|poe|poem|bota)/;

/**
 * Heurística determinística (ZERO IA) para a grande maioria dos pedidos reais:
 * cor, cor de fundo, tamanho, peso, alinhamento, caixa alta, bordas, sombra,
 * ocultar/remover blocos e troca de textos. A IA só entra quando NADA aqui casa.
 */
/**
 * Pedido de cor GLOBAL ("mude o site para verde", "fundo preto", "tema escuro")
 * vira MUTATE_TOKENS — nunca regra de cor em textos.
 */
export function detectThemeEdit(prompt: string): EditOp | null {
  const flat = deburr(prompt);
  const target = findTarget(flat);
  const global = !target || target.selector === "body";
  if (!global) return null;
  if (/\b(titulo|texto|botao|botoes|link|menu|rodape|icone|borda)\b/.test(flat)) return null;
  const intent = detectColorIntent(prompt);
  const named = findColor(prompt, flat);
  const isBg = /\b(fundo|background|plano de fundo)\b/.test(flat);
  const themeWord = /\b(tema|modo)\s+(escur|clar|dark|light)/.test(flat);
  if (!intent && !named) return null;
  if (!(CHANGE_VERB.test(flat) || /\b(cor|cores|tema|paleta|site|fundo)\b/.test(flat))) return null;
  const layer: PaletteLayer = {};
  const hues = intent ? intent.requested.filter((r) => !/^(escuro|claro)$/.test(r)) : [];
  if (intent) {
    if (intent.explicitMood || themeWord) layer.theme_mode = intent.mood;
    if (intent.background) layer.background_color = intent.background;
    if (hues.length) {
      if (isBg && !intent.background) {
        // "fundo azul": a cor pedida é o fundo; o modo segue a luminância real.
        layer.background_color = intent.primary;
        layer.theme_mode = relativeLuminance(intent.primary) < 0.18 ? "dark" : "light";
      } else {
        layer.primary_color = intent.primary;
        if (intent.accent2) layer.accent_color = intent.accent2;
      }
    }
  } else if (named && /^#/.test(named)) {
    if (isBg) { layer.background_color = named; layer.theme_mode = relativeLuminance(named) < 0.18 ? "dark" : "light"; }
    else layer.primary_color = named;
  }
  return Object.keys(layer).length ? { op: "set_palette", layer } : null;
}

export function planDeterministic(prompt: string, html?: string): EditOp[] | null {
  const flat = deburr(prompt);
  const ops: EditOp[] = [];
  const target = findTarget(flat);
  const sel = target?.selector ?? null;
  const quotes = quoted(prompt);
  const color = findColor(prompt, flat);

  /* 0) Contato (WhatsApp, telefone, e-mail, Instagram, endereço) tem prioridade. */
  const contact = parseContactIntent(prompt);
  if (contact) return [{ op: "set_contact", contact }];


  /* 1) Troca de texto: "troque X por Y" / 'mude "X" para "Y"' */
  if (quotes.length >= 2 && CHANGE_VERB.test(flat)) {
    ops.push({ op: "replace_text", find: quotes[0]!, replace: quotes[1]!, all: /\btodos?\b|\btodas?\b/.test(flat) });
  }

  /* 2) "mude o título para "Novo"" — descobre o texto atual no próprio HTML */
  if (ops.length === 0 && quotes.length === 1 && html && target?.tags && CHANGE_VERB.test(flat) && !color) {
    const current = firstTagText(html, target.tags);
    if (current && current !== quotes[0]) {
      ops.push({ op: "replace_text", find: current, replace: quotes[0]! });
    }
  }

  /* 3) Remover / esconder */
  if (/\b(remov|remova|tira|tire|apag|delet|exclu|escond|oculta|ocultar)\w*/.test(flat)) {
    if (quotes.length === 1) ops.push({ op: "remove_block", find: quotes[0]! });
    else if (sel) ops.push({ op: "add_css", css: `${sel}{display:none !important;}` });
  }

  /* 4) Cor / cor de fundo — basta uma cor nomeada/hex + um alvo ou verbo de mudança.
   *    "fundo escuro"/"fundo claro" (sem cor nomeada) também vale como pedido. */
  const moodOnly = !color && /\bfundo\s+(escur[oa]|clar[oa])\b/.test(flat)
    ? (/\bfundo\s+escur[oa]\b/.test(flat) ? "#0b0b0d" : "#ffffff")
    : null;
  const effectiveColor = color ?? moodOnly;
  const wantsColor =
    !!effectiveColor &&
    (/\b(cor|cores|colorir|colore|pinta|pintar|fundo|background)\b/.test(flat) || !!sel || CHANGE_VERB.test(flat) || !!moodOnly);
  if (wantsColor && effectiveColor) {
    const isBg = /\b(fundo|background|plano de fundo)\b/.test(flat);
    const wholeSite = !sel || sel === "body";
    const themeOp = wholeSite ? detectThemeEdit(prompt) : null;
    if (themeOp) {
      ops.push(themeOp);
    } else if (wholeSite && isBg) {
      // Fundo do SITE INTEIRO: body sozinho não aparece porque header/section/footer
      // trazem o próprio background. Neutralizamos os blocos e ajustamos o contraste.
      ops.push({ op: "add_css", css: pageBackgroundCss(effectiveColor) });
    } else {
      // Alvo específico (ex.: "título azul"). Cor global NUNCA chega aqui.
      const selector = sel ?? "h1, h2";
      const prop = isBg ? "background-color" : "color";
      ops.push({ op: "add_css", css: `${selector}{${prop}:${effectiveColor} !important;}` });
    }
  }

  /* 5) Tamanho de fonte */
  const sizeKey = Object.keys(SIZE_STEPS).find((k) => flat.includes(k));
  if (sizeKey && /(fonte|letra|texto|titulo|subtitulo|tamanho|aument|diminu|reduz|maior|menor|botao|botoes|preco)/.test(flat)) {
    const factor = SIZE_STEPS[sizeKey]!;
    ops.push({ op: "add_css", css: `${sel ?? "body"}{font-size:${factor}em !important;}` });
  }

  const px = /(\d{1,3})\s*px/.exec(flat);
  if (!sizeKey && px && /\b(fonte|letra|tamanho|texto|titulo)\b/.test(flat)) {
    ops.push({ op: "add_css", css: `${sel ?? "body"}{font-size:${px[1]}px !important;}` });
  }

  /* 6) Peso, estilo e caixa */
  if (/\b(negrito|bold|mais forte|em destaque)\b/.test(flat)) {
    ops.push({ op: "add_css", css: `${sel ?? "h1, h2, h3"}{font-weight:800 !important;}` });
  }
  if (/\b(mais fino|light|menos forte)\b/.test(flat)) {
    ops.push({ op: "add_css", css: `${sel ?? "h1, h2, h3"}{font-weight:400 !important;}` });
  }
  if (/\b(italico|itálico|cursiva)\b/.test(flat)) {
    ops.push({ op: "add_css", css: `${sel ?? "p"}{font-style:italic !important;}` });
  }
  if (/\b(maiuscul\w+|caixa alta|tudo em maiusculo)\b/.test(flat)) {
    ops.push({ op: "add_css", css: `${sel ?? "h1, h2"}{text-transform:uppercase !important;}` });
  }
  if (/\b(minuscul\w+|caixa baixa)\b/.test(flat)) {
    ops.push({ op: "add_css", css: `${sel ?? "h1, h2"}{text-transform:none !important;}` });
  }

  /* 7) Alinhamento */
  if (/\b(centraliz\w+|no centro|ao centro)\b/.test(flat)) {
    ops.push({ op: "add_css", css: `${sel ?? "h1, h2, p"}{text-align:center !important;}` });
  } else if (/\b(a esquerda|alinhar a esquerda|esquerda)\b/.test(flat) && /\b(alinh|text)\w*/.test(flat)) {
    ops.push({ op: "add_css", css: `${sel ?? "h1, h2, p"}{text-align:left !important;}` });
  } else if (/\b(a direita|alinhar a direita)\b/.test(flat)) {
    ops.push({ op: "add_css", css: `${sel ?? "h1, h2, p"}{text-align:right !important;}` });
  }

  /* 8) Bordas, sombra e espaçamento */
  if (/\b(arredond\w+|borda redonda|cantos redondos)\b/.test(flat)) {
    const r = /(\d{1,3})\s*px/.exec(flat)?.[1] ?? "16";
    ops.push({ op: "add_css", css: `${sel ?? "button, .btn, .card, img"}{border-radius:${r}px !important;}` });
  }
  if (/\b(quadrad\w+|sem arredond\w+)\b/.test(flat)) {
    ops.push({ op: "add_css", css: `${sel ?? "button, .btn, .card, img"}{border-radius:0 !important;}` });
  }
  if (/\b(sombra)\b/.test(flat)) {
    const remove = /\b(sem|remov|tira|tire)\w*\s+sombra\b/.test(flat);
    ops.push({
      op: "add_css",
      css: `${sel ?? ".card, button, .btn"}{box-shadow:${remove ? "none" : "0 10px 30px rgba(0,0,0,.18)"} !important;}`,
    });
  }
  if (/\b(mais espac\w+|mais respiro|aument\w+ o espac\w+)\b/.test(flat)) {
    ops.push({ op: "add_css", css: `${sel ?? "section"}{padding-top:64px !important;padding-bottom:64px !important;}` });
  }
  if (/\b(menos espac\w+|mais compact\w+|diminu\w+ o espac\w+)\b/.test(flat)) {
    ops.push({ op: "add_css", css: `${sel ?? "section"}{padding-top:24px !important;padding-bottom:24px !important;}` });
  }

  /* 9) Visibilidade explícita */
  if (/\b(mostr\w+|exib\w+|reapare\w+|voltar a aparecer)\b/.test(flat) && sel) {
    ops.push({ op: "add_css", css: `${sel}{display:revert !important;}` });
  }

  /* 10) IMAGENS — trocar foto (banco nativo de mídia ou URL informada). */
  const urlInPrompt = /https?:\/\/[^\s"'<>]+\.(?:jpg|jpeg|png|webp|avif)(?:\?[^\s"'<>]*)?/i.exec(prompt)?.[0];
  const wantsImage = /\b(imagem|imagens|foto|fotos|banner|logo do site|ilustra\w+)\b/.test(flat);
  if (wantsImage && (CHANGE_VERB.test(flat) || urlInPrompt || /\b(atualiz|renov|outra|outras|nova|novas)\w*/.test(flat))) {
    const nth = /\b(primeir|1a|1º)\w*/.test(flat) ? 1 : /\b(segund|2a|2º)\w*/.test(flat) ? 2 : /\b(terceir|3a|3º)\w*/.test(flat) ? 3 : undefined;
    const all = /\btodas?\b|\btodos?\b/.test(flat);
    const queryHint = quotes[0] ?? (/\b(hero|topo|banner)\b/.test(flat) ? "hero" : undefined);
    ops.push({
      op: "replace_image",
      ...(urlInPrompt ? { url: urlInPrompt } : {}),
      ...(nth ? { index: nth } : {}),
      ...(all ? { all: true } : {}),
      ...(queryHint ? { query: queryHint } : {}),
    });
  }

  /* 11) NOVAS SEÇÕES — o site cresce sem regerar nada. */
  const SECTION_WORDS: Array<[RegExp, SectionKind]> = [
    [/\bdepoiment|testemunh|avalia(c|ç)\w*/, "depoimentos"],
    [/\bfaq|perguntas frequentes|duvidas\b/, "faq"],
    [/\bpre(c|ç)os?|planos?|tabela de valores/, "precos"],
    [/\bcontato|fale conosco|formulario de contato/, "contato"],
    [/\bchamada para acao|cta|call to action/, "cta"],
    [/\bgaleria|portfolio|fotos do trabalho/, "galeria"],
    [/\bsobre (nos|a empresa)|quem somos/, "sobre"],
    [/\bequipe|time|profissionais/, "equipe"],
    [/\bhorario|funcionamento/, "horarios"],
    [/\bbeneficios|vantagens|diferenciais/, "beneficios"],
  ];
  if (/\b(adicion\w+|acrescent\w+|cri\w+|inclu\w+|insir\w+|coloc\w+|poe|bota)\w*/.test(flat) && !/\bremov|tira|apag/.test(flat)) {
    const found = SECTION_WORDS.find(([re]) => re.test(flat));
    if (found) {
      const position = /\bno topo|no inicio|primeir/.test(flat) ? "start" : /\bdepois do (hero|topo)/.test(flat) ? "after_hero" : "end";
      ops.push({ op: "add_section", kind: found[1], position });
    }
  }

  /* 12) Duplicar e reordenar blocos. */
  if (/\b(duplic\w+|copi\w+ (a|o) (secao|bloco|card))/.test(flat) && quotes[0]) {
    ops.push({ op: "duplicate_block", find: quotes[0]! });
  }
  if (/\b(mov\w+|sub\w+|desc\w+|reorden\w+|passa\w+ para)/.test(flat) && quotes[0]) {
    const direction = /\bpara o topo|para o inicio|primeiro\b/.test(flat)
      ? "start"
      : /\bpara o final|para o fim|ultimo\b/.test(flat)
        ? "end"
        : /\bpara baixo|desc\w+/.test(flat)
          ? "down"
          : "up";
    ops.push({ op: "move_block", find: quotes[0]!, direction });
  }

  /* 13) Links, WhatsApp e alt de imagem. */
  const link = /https?:\/\/[^\s"'<>]+/.exec(prompt)?.[0];
  if (link && !urlInPrompt && /\b(link|url|direcion\w+|aponta\w+|bot(a|ã)o)\b/.test(flat) && quotes[0]) {
    ops.push({ op: "set_attr", find: quotes[0]!, attr: "href", value: link });
  }
  /* WhatsApp/telefone já são tratados no passo 0 (motor de contato). */

  if (/\b(alt|descri(c|ç)ao da imagem|acessibilidade)\b/.test(flat) && quotes.length >= 2) {
    ops.push({ op: "set_attr", find: quotes[0]!, attr: "alt", value: quotes[1]! });
  }

  /* 14) Melhorar textos (copy polish nativo, sem IA). */
  if (/\b(melhor\w+|aprimor\w+|profissional\w*|mais persuasiv\w+|revis\w+|reescrev\w+)\b/.test(flat) && !color) {
    const scope = /\btitulo/.test(flat)
      ? "titulo"
      : /\bsubtitulo/.test(flat)
        ? "subtitulo"
        : /\bbot(a|ã)o|botoes/.test(flat)
          ? "botoes"
          : /\btexto|paragrafo|copy|conteudo/.test(flat)
            ? "textos"
            : "todos";
    ops.push({ op: "improve_text", scope });
  }

  /* 15) Tipografia. */
  const fontMatch = /\b(?:fonte|tipografia|letra)\s*(?:para|:)?\s*["“']?([A-Za-z][A-Za-z\s]{2,30})["”']?/.exec(prompt);
  if (fontMatch && /\b(fonte|tipografia)\b/.test(flat) && !/tamanho|maior|menor/.test(flat)) {
    const css = fontCss(fontMatch[1]!.trim(), /titulo/.test(flat) ? "titulos" : /corpo|texto/.test(flat) ? "corpo" : "todos");
    if (css) ops.push({ op: "add_css", css });
  }

  /* 16) Fallback nativo: pedido de imagem sem alvo claro ainda vira troca de foto. */
  if (ops.length === 0 && html && wantsImage && listImages(html).length > 0) {
    ops.push({ op: "replace_image" });
  }

  return ops.length > 0 ? ops.slice(0, 8) : null;
}


/** Aliases comuns devolvidos pelo modelo → nomes canônicos das operações. */
const OP_ALIASES: Record<string, string> = {
  set_text: "replace_text",
  update_text: "replace_text",
  change_text: "replace_text",
  edit_text: "replace_text",
  replace_content: "replace_text",
  text: "replace_text",
  set_html: "replace_html",
  update_html: "replace_html",
  html: "replace_html",
  change_color: "replace_color",
  set_color: "replace_color",
  color: "replace_color",
  css: "add_css",
  style: "add_css",
  set_style: "add_css",
  add_style: "add_css",
  inject_css: "add_css",
  delete_block: "remove_block",
  remove_section: "remove_block",
  delete_section: "remove_block",
  remove: "remove_block",
  insert_section: "add_section",
  new_section: "add_section",
  add_block: "add_section",
  set_image: "replace_image",
  change_image: "replace_image",
  swap_image: "replace_image",
  image: "replace_image",
  set_attribute: "set_attr",
  attr: "set_attr",
  set_link: "set_attr",
  copy_block: "duplicate_block",
  reorder_block: "move_block",
  rewrite_text: "improve_text",
  improve_copy: "improve_text",
};

export function extractPlanJson(raw: string): EditOp[] {
  const text = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = text.indexOf("{");
  const arrStart = text.indexOf("[");
  const slice =
    start !== -1 && (arrStart === -1 || start < arrStart)
      ? text.slice(start, text.lastIndexOf("}") + 1)
      : text.slice(arrStart, text.lastIndexOf("]") + 1);
  let parsed: unknown;
  try {
    parsed = JSON.parse(slice);
  } catch {
    throw new SiteEditError("PLAN_UNPARSEABLE", "Não consegui interpretar o pedido. Reformule com mais detalhes.");
  }
  const container = parsed as Record<string, unknown>;
  const rawList = Array.isArray(parsed)
    ? parsed
    : (container["operations"] ?? container["ops"] ?? container["edits"] ?? container["changes"] ?? null);
  // O modelo às vezes devolve uma única operação (objeto solto, sem array).
  const list: unknown[] = Array.isArray(rawList)
    ? rawList
    : rawList && typeof rawList === "object"
      ? [rawList]
      : !Array.isArray(parsed) && typeof container["op"] === "string"
        ? [container]
        : [];
  const allowed = new Set([
    "replace_text",
    "replace_html",
    "replace_color",
    "add_css",
    "remove_block",
    ...ADVANCED_OPS,
  ]);
  const ops = (list as Record<string, unknown>[])
    .filter((o) => o && typeof o === "object")
    .map((o) => {
      const name = String(o["op"] ?? o["type"] ?? o["action"] ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
      const canonical = allowed.has(name) ? name : (OP_ALIASES[name] ?? name);
      return { ...o, op: canonical };
    })
    .filter((o) => allowed.has(String(o.op)))
    .slice(0, 12) as EditOp[];
  if (ops.length === 0) {
    throw new SiteEditError("NO_OPS", "Não identifiquei uma alteração aplicável no seu pedido.");
  }
  return ops;
}


/** Recorta o HTML para caber no contexto do modelo, preservando head + body. */
export function compactForPrompt(html: string, budget = 60000): string {
  if (html.length <= budget) return html;
  const headEnd = html.search(/<\/head>/i);
  const head = headEnd > 0 ? html.slice(0, headEnd + 7) : "";
  const rest = html.slice(head.length);
  const keep = Math.max(2000, budget - head.length);
  return `${head}${rest.slice(0, keep)}\n<!-- ...HTML truncado... -->`;
}

export function buildPlannerPrompt(prompt: string, html: string): { system: string; user: string } {
  const system = [
    "Você é o motor de edição cirúrgica de sites da Nexora.",
    "Receberá o HTML atual de um site e um pedido do dono em linguagem natural.",
    "Sua ÚNICA saída é JSON válido: {\"summary\":\"...\",\"operations\":[...]}.",
    "Regras absolutas:",
    "- Altere SOMENTE o que foi pedido. Nunca reescreva o site.",
    "- Use o MENOR número de operações possível (idealmente 1).",
    "- `find` deve ser copiado LITERALMENTE do HTML fornecido (com a mesma capitalização e espaços).",
    "- Nunca insira <script>, <iframe> ou atributos on*.",
    "Operações disponíveis:",
    '  {"op":"replace_text","find":"texto exato","replace":"novo texto","all":false}',
    '  {"op":"replace_html","find":"<snippet exato>","replace":"<novo snippet>"}',
    '  {"op":"replace_color","from":"#hex atual","to":"#hex novo"}',
    '  {"op":"add_css","css":"h1{color:#111 !important}"}',
    '  {"op":"remove_block","find":"texto dentro do bloco a remover"}',
    "Prefira replace_text para conteúdo e add_css para aparência.",
  ].join("\n");
  const user = [
    `PEDIDO DO DONO: "${prompt}"`,
    "",
    "HTML ATUAL:",
    compactForPrompt(html),
    "",
    "Responda apenas com o JSON.",
  ].join("\n");
  return { system, user };
}
