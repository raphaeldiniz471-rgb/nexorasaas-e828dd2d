/**
 * NEXORA V9 — DOM-LITE.
 *
 * Árvore DOM + motor de cascata mínimo, usados quando não há navegador
 * (publish gate no Worker, testes, geração). Quando existe navegador real,
 * `computed-style-auditor` usa `window.getComputedStyle` — este módulo é o
 * fallback determinístico, nunca um "segundo renderer".
 */

export type LiteNode = {
  tag: string;
  id: string;
  classes: string[];
  attrs: Record<string, string>;
  inline: string;
  children: LiteNode[];
  parent: LiteNode | null;
  /** índice do nó na ordem do documento */
  index: number;
  text: string;
};

const VOID = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr",
]);
const SKIP_CONTENT = new Set(["script", "style", "template"]);

function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([:\w-]+)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    const name = m[1].toLowerCase();
    attrs[name] = (m[3] ?? m[4] ?? m[5] ?? "").trim();
  }
  return attrs;
}

/** Parser tolerante: o HTML gerado é confiável em estrutura, não em formatação. */
export function parseHtml(html: string): { root: LiteNode; all: LiteNode[]; styles: string[] } {
  const styles = [...(html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) ?? [])].map((s) =>
    s.replace(/^<style[^>]*>/i, "").replace(/<\/style>$/i, ""),
  );
  const clean = html.replace(/<!--[\s\S]*?-->/g, "");
  const root: LiteNode = { tag: "#root", id: "", classes: [], attrs: {}, inline: "", children: [], parent: null, index: 0, text: "" };
  const all: LiteNode[] = [];
  const stack: LiteNode[] = [root];
  const re = /<\/?([a-zA-Z][\w:-]*)([^>]*)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  let idx = 0;
  while ((m = re.exec(clean))) {
    const [full, tagName, rawAttrs, text] = m;
    const parent = stack[stack.length - 1];
    if (text !== undefined) {
      parent.text += text;
      continue;
    }
    const tag = tagName.toLowerCase();
    if (full.startsWith("</")) {
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    const attrs = parseAttrs(rawAttrs ?? "");
    const node: LiteNode = {
      tag,
      id: attrs["id"] ?? "",
      classes: (attrs["class"] ?? "").split(/\s+/).filter(Boolean),
      attrs,
      inline: attrs["style"] ?? "",
      children: [],
      parent,
      index: ++idx,
      text: "",
    };
    parent.children.push(node);
    all.push(node);
    const selfClosing = /\/\s*>$/.test(full) || VOID.has(tag);
    if (!selfClosing) {
      if (SKIP_CONTENT.has(tag)) {
        const close = new RegExp(`</${tag}\\s*>`, "i");
        const rest = clean.slice(re.lastIndex);
        const found = rest.search(close);
        if (found >= 0) re.lastIndex += found + rest.slice(found).indexOf(">") + 1;
        continue;
      }
      stack.push(node);
    }
  }
  return { root, all, styles };
}

/* ── SELETORES (subconjunto real usado pelo sistema) ───────────────── */

type Compound = {
  tag?: string;
  id?: string;
  classes: string[];
  attrs: Array<{ name: string; op?: "=" | "*=" | "^=" | "~="; value?: string }>;
  root?: boolean;
  unsupported?: boolean;
};
type Selector = { parts: Array<{ c: Compound; combinator: " " | ">" }>; specificity: number };

function parseCompound(src: string): Compound {
  const c: Compound = { classes: [], attrs: [] };
  let s = src;
  if (s.includes("::")) c.unsupported = true;
  s = s.replace(/::[a-z-]+/g, "");
  s = s.replace(/:root/g, () => {
    c.root = true;
    return "";
  });
  s = s.replace(/:[a-z-]+(\([^)]*\))?/g, () => {
    c.unsupported = true;
    return "";
  });
  const attrRe = /\[([\w-]+)(?:([*^~]?=)"?([^\]"]*)"?)?\]/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(s))) c.attrs.push({ name: m[1].toLowerCase(), op: m[2] as Compound["attrs"][number]["op"], value: m[3] });
  s = s.replace(attrRe, "");
  const idm = s.match(/#([\w-]+)/);
  if (idm) c.id = idm[1];
  s = s.replace(/#[\w-]+/g, "");
  for (const cm of s.matchAll(/\.([\w-]+)/g)) c.classes.push(cm[1]);
  s = s.replace(/\.[\w-]+/g, "").trim();
  if (s && s !== "*") c.tag = s.toLowerCase();
  return c;
}

export function parseSelector(sel: string): Selector {
  const tokens = sel.trim().replace(/\s*>\s*/g, " > ").split(/\s+/);
  const parts: Selector["parts"] = [];
  let combinator: " " | ">" = " ";
  for (const t of tokens) {
    if (t === ">") {
      combinator = ">";
      continue;
    }
    if (t === "+" || t === "~") {
      parts.push({ c: { classes: [], attrs: [], unsupported: true }, combinator: " " });
      combinator = " ";
      continue;
    }
    parts.push({ c: parseCompound(t), combinator });
    combinator = " ";
  }
  let spec = 0;
  for (const p of parts) {
    if (p.c.id) spec += 100;
    spec += (p.c.classes.length + p.c.attrs.length + (p.c.root ? 1 : 0)) * 10;
    if (p.c.tag) spec += 1;
  }
  return { parts, specificity: spec };
}

function matchesCompound(node: LiteNode, c: Compound, isRoot: boolean): boolean {
  if (c.unsupported) return false;
  if (c.root && !isRoot) return false;
  if (c.tag && node.tag !== c.tag) return false;
  if (c.id && node.id !== c.id) return false;
  for (const cl of c.classes) if (!node.classes.includes(cl)) return false;
  for (const a of c.attrs) {
    const v = node.attrs[a.name];
    if (v === undefined) return false;
    if (!a.op) continue;
    const target = a.value ?? "";
    if (a.op === "=" && v !== target) return false;
    if (a.op === "*=" && !v.includes(target)) return false;
    if (a.op === "^=" && !v.startsWith(target)) return false;
    if (a.op === "~=" && !v.split(/\s+/).includes(target)) return false;
  }
  return true;
}

export function matches(node: LiteNode, selector: Selector, rootTag = "html"): boolean {
  const parts = selector.parts;
  if (!parts.length) return false;
  let i = parts.length - 1;
  let cur: LiteNode | null = node;
  const isRoot = (n: LiteNode) => n.tag === rootTag || n.tag === "html" || n.parent?.tag === "#root";
  if (!matchesCompound(cur, parts[i].c, isRoot(cur))) return false;
  let combinator = parts[i].combinator;
  i--;
  cur = cur.parent;
  while (i >= 0) {
    if (combinator === ">") {
      if (!cur || cur.tag === "#root" || !matchesCompound(cur, parts[i].c, isRoot(cur))) return false;
      combinator = parts[i].combinator;
      cur = cur.parent;
      i--;
      continue;
    }
    let found: LiteNode | null = null;
    let walker: LiteNode | null = cur;
    while (walker && walker.tag !== "#root") {
      if (matchesCompound(walker, parts[i].c, isRoot(walker))) {
        found = walker;
        break;
      }
      walker = walker.parent;
    }
    if (!found) return false;
    combinator = parts[i].combinator;
    cur = found.parent;
    i--;
  }
  return true;
}

/* ── CSS ───────────────────────────────────────────────────────────── */

export type CssDecl = { prop: string; value: string; important: boolean };
export type CssRule = { selector: Selector; raw: string; decls: CssDecl[]; order: number };

export function parseDeclarations(block: string): CssDecl[] {
  const decls: CssDecl[] = [];
  for (const chunk of block.split(";")) {
    const i = chunk.indexOf(":");
    if (i < 0) continue;
    const prop = chunk.slice(0, i).trim().toLowerCase();
    let value = chunk.slice(i + 1).trim();
    if (!prop || !value) continue;
    const important = /!important$/i.test(value);
    if (important) value = value.replace(/!important$/i, "").trim();
    decls.push({ prop, value, important });
  }
  return decls;
}

/** Parser CSS tolerante; at-rules com bloco aninhado são achatadas (media aplica). */
export function parseCss(css: string): CssRule[] {
  const rules: CssRule[] = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let order = 0;
  const walk = (src: string) => {
    const re = /([^{}]+)\{([\s\S]*?)\}/g;
    let m: RegExpExecArray | null;
    let depthSafe = 0;
    while ((m = re.exec(src)) && depthSafe++ < 5000) {
      const sel = m[1].trim();
      const body = m[2];
      if (sel.startsWith("@")) {
        if (/^@(media|supports|layer)/i.test(sel)) walk(body);
        continue;
      }
      const decls = parseDeclarations(body);
      if (!decls.length) continue;
      for (const one of sel.split(",")) {
        const s = one.trim();
        if (!s) continue;
        rules.push({ selector: parseSelector(s), raw: s, decls, order: order++ });
      }
    }
  };
  // remove blocos aninhados de at-rules do fluxo principal, tratando-os separadamente
  const atBlocks: string[] = [];
  const stripped = clean.replace(/@(?:media|supports|layer)[^{]*\{([\s\S]*?)\n?\}\s*(?=@|\.|#|\w|$)/g, (_all, inner: string) => {
    atBlocks.push(inner);
    return "";
  });
  walk(stripped);
  for (const b of atBlocks) walk(b);
  return rules;
}
