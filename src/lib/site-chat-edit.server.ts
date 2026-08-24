/**
 * NEXORA — SITE CHAT EDIT ENGINE (migração do "Editor do Site" para o chat).
 *
 * A pessoa descreve em linguagem natural o que quer mudar; o motor:
 *  1) planeja operações CIRÚRGICAS (nunca regenera o site),
 *  2) aplica de forma determinística em string (sem DOM, worker-safe),
 *  3) BLINDA com validações estruturais (antes/depois),
 *  4) grava uma nova versão e sinaliza que precisa publicar para o link atualizar.
 */

export type EditOp =
  | { op: "replace_text"; find: string; replace: string; all?: boolean }
  | { op: "replace_html"; find: string; replace: string; all?: boolean }
  | { op: "replace_color"; from: string; to: string }
  | { op: "add_css"; css: string }
  | { op: "remove_block"; find: string };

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
  const delta = Math.abs(b.length - a.length) / Math.max(1, a.length);
  const maxDelta = removalRequested ? 0.5 : 0.3;
  if (delta > maxDelta) {
    throw new SiteEditError(
      "CHANGE_TOO_BROAD",
      "A alteração afetaria uma parte grande demais do site. Descreva o pedido de forma mais específica.",
    );
  }
  if (!removalRequested) {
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

/** Aplica operações de forma determinística. Nunca lança por operação inválida. */
export function applyOps(html: string, ops: EditOp[]): ApplyOutcome {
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
        const occurrences = countOccurrences(out, find);
        if (occurrences === 0) {
          results.push({ op: op.op, ok: false, detail: `Não encontrei "${find.slice(0, 60)}" no site` });
          continue;
        }
        if (occurrences > 1 && !op.all) {
          out = out.replace(find, replace);
          results.push({ op: op.op, ok: true, detail: `1ª de ${occurrences} ocorrências atualizada`, occurrences: 1 });
          continue;
        }
        out = op.all ? out.replace(new RegExp(escapeRegExp(find), "g"), replace) : out.replace(find, replace);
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

/* ------------------------- PLANEJAMENTO (IA) ------------------------- */

const NAMED_COLORS: Record<string, string> = {
  vermelho: "#ef4444",
  azul: "#3b82f6",
  verde: "#22c55e",
  amarelo: "#eab308",
  laranja: "#f97316",
  roxo: "#8b5cf6",
  rosa: "#ec4899",
  preto: "#000000",
  branco: "#ffffff",
  cinza: "#6b7280",
  dourado: "#d4af37",
  bege: "#e8dcc8",
  turquesa: "#14b8a6",
  marrom: "#7c4a2d",
};

const TITLE_SELECTORS: Record<string, string> = {
  título: "h1, h2",
  titulo: "h1, h2",
  títulos: "h1, h2, h3",
  titulos: "h1, h2, h3",
  botão: "button, .btn, a[class*=btn]",
  botao: "button, .btn, a[class*=btn]",
  botões: "button, .btn, a[class*=btn]",
  botoes: "button, .btn, a[class*=btn]",
  texto: "p",
  textos: "p",
  parágrafo: "p",
  paragrafo: "p",
  links: "a",
  fundo: "body",
};

/** Heurística determinística (sem IA) para pedidos simples e frequentes. */
export function planDeterministic(prompt: string): EditOp[] | null {
  const p = prompt.toLowerCase();
  const wantsColor = /\b(cor|colore?|pinta|pintar)\b/.test(p);
  if (!wantsColor) return null;

  const targetKey = Object.keys(TITLE_SELECTORS).find((k) => p.includes(k));
  const colorKey = Object.keys(NAMED_COLORS).find((k) => p.includes(k));
  const hex = /#([0-9a-f]{3}|[0-9a-f]{6})\b/i.exec(prompt)?.[0];
  const color = hex ? normalizeColor(hex) : colorKey ? NAMED_COLORS[colorKey]! : null;
  if (!targetKey || !color) return null;

  const selector = TITLE_SELECTORS[targetKey]!;
  const prop = selector === "body" || /fundo|background/.test(p) ? "background-color" : "color";
  return [{ op: "add_css", css: `${selector}{${prop}:${color} !important;}` }];
}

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
  const list = Array.isArray(parsed)
    ? parsed
    : ((parsed as { operations?: unknown[]; ops?: unknown[] }).operations ??
       (parsed as { ops?: unknown[] }).ops ??
       []);
  const allowed = new Set(["replace_text", "replace_html", "replace_color", "add_css", "remove_block"]);
  const ops = (list as Record<string, unknown>[])
    .filter((o) => o && typeof o === "object" && allowed.has(String(o["op"])))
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
