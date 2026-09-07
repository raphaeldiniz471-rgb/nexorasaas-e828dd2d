/**
 * NEXORA — MAPA SEMÂNTICO DO PROJETO (Edit Engine V50).
 *
 * Transforma o HTML persistido em uma representação semântica estável:
 * cada seção e cada elemento editável ganha uma identidade persistente
 * (`data-nx-id`) gravada no próprio HTML — ou seja, a identidade sobrevive
 * a quantas edições o usuário fizer.
 *
 * Tudo é feito em string (worker-safe, sem DOM) e de forma determinística.
 */

export type SectionRole =
  | "header"
  | "hero"
  | "benefits"
  | "services"
  | "gallery"
  | "experience"
  | "about"
  | "testimonials"
  | "team"
  | "process"
  | "faq"
  | "location"
  | "contact"
  | "pricing"
  | "cta"
  | "footer"
  | "section";

export type ElementRole =
  | "title"
  | "subtitle"
  | "text"
  | "button"
  | "image"
  | "card"
  | "price"
  | "link"
  | "form";

export type SemanticElement = {
  id: string;
  role: ElementRole;
  tag: string;
  /** índice do elemento dentro da seção, por papel (1-based) */
  index: number;
  /** índice global do elemento no documento, por papel (1-based) */
  globalIndex: number;
  text: string;
  sectionId: string;
  sectionRole: SectionRole;
  primary: boolean;
};

export type SemanticSection = {
  id: string;
  role: SectionRole;
  index: number;
  anchor: string | null;
  title: string;
  elements: SemanticElement[];
};

export type SemanticMap = {
  html: string;
  sections: SemanticSection[];
  elements: SemanticElement[];
};

const deburr = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const ROLE_HINTS: Array<[RegExp, SectionRole]> = [
  [/hero|banner|topo-principal/, "hero"],
  [/benefic|vantagem|vantagens|diferenc/, "benefits"],
  [/servico|servicos|cardapio|produto|produtos|imovel|imoveis|curso|cursos/, "services"],
  [/galeria|gallery|portfolio/, "gallery"],
  [/experienc|experience/, "experience"],
  [/sobre|about|story|quem-somos/, "about"],
  [/depoiment|testimonial|avaliac/, "testimonials"],
  [/equipe|team|profissiona/, "team"],
  [/processo|process|como-funciona/, "process"],
  [/faq|duvida|perguntas/, "faq"],
  [/localizacao|location|mapa|endereco|horario/, "location"],
  [/contato|contact|fale-conosco/, "contact"],
  [/preco|precos|plano|planos|pricing/, "pricing"],
  [/cta|chamada|call-to-action/, "cta"],
];

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function attr(openTag: string, name: string): string | null {
  const m = new RegExp(`${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(openTag);
  return m ? m[1]! : null;
}

function roleFromTag(tag: string, openTag: string, body: string, isFirst: boolean): SectionRole {
  const t = tag.toLowerCase();
  if (t === "header" || t === "nav") return "header";
  if (t === "footer") return "footer";
  const hay = deburr(
    [attr(openTag, "id"), attr(openTag, "data-section"), attr(openTag, "data-kind"), attr(openTag, "class")]
      .filter(Boolean)
      .join(" "),
  );
  for (const [re, role] of ROLE_HINTS) if (re.test(hay)) return role;
  const text = deburr(stripTags(body).slice(0, 240));
  for (const [re, role] of ROLE_HINTS) if (re.test(text)) return role;
  if (isFirst) return "hero";
  return "section";
}

/**
 * Injeta `data-nx-id` estável em seções e elementos editáveis.
 * Idempotente: rodar duas vezes não muda nada.
 */
export function ensureSemanticIds(html: string): string {
  let out = html;

  // 1) Seções (inclui header/footer) recebem sec-N na ordem do documento.
  let secCount = 0;
  out = out.replace(/<(section|header|footer)\b([^>]*)>/gi, (full, tag: string, rest: string) => {
    secCount += 1;
    if (/data-nx-id\s*=/.test(rest)) return full;
    return `<${tag} data-nx-id="sec-${secCount}"${rest}>`;
  });

  // 2) Elementos dentro de cada seção.
  const bounds = sectionBounds(out);
  // percorre de trás para frente para não invalidar índices
  for (let i = bounds.length - 1; i >= 0; i--) {
    const b = bounds[i]!;
    const region = out.slice(b.start, b.end);
    const tagged = tagElements(region, b.id);
    if (tagged !== region) out = out.slice(0, b.start) + tagged + out.slice(b.end);
  }
  return out;
}

type Bound = { id: string; tag: string; openTag: string; start: number; end: number };

function sectionBounds(html: string): Bound[] {
  const re = /<(section|header|footer)\b([^>]*)>/gi;
  const opens: Array<{ tag: string; openTag: string; index: number; id: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const openTag = m[0]!;
    opens.push({
      tag: m[1]!.toLowerCase(),
      openTag,
      index: m.index,
      id: attr(openTag, "data-nx-id") ?? `sec-${opens.length + 1}`,
    });
  }
  return opens.map((o, i) => ({
    id: o.id,
    tag: o.tag,
    openTag: o.openTag,
    start: o.index,
    end: i + 1 < opens.length ? opens[i + 1]!.index : html.length,
  }));
}

const COUNTERS = ["title", "subtitle", "text", "button", "image", "card", "price", "link", "form"] as const;

function tagElements(region: string, sectionId: string): string {
  const counters: Record<string, number> = {};
  for (const c of COUNTERS) counters[c] = 0;
  const next = (role: string) => `${sectionId}-${role}-${(counters[role] = (counters[role] ?? 0) + 1)}`;

  let out = region;

  const stamp = (re: RegExp, role: string) => {
    out = out.replace(re, (full: string, ...rest: unknown[]) => {
      const openTag = full;
      if (/data-nx-id\s*=/.test(openTag)) return full;
      const tagName = String(rest[0]);
      return openTag.replace(new RegExp(`^<${tagName}`, "i"), `<${tagName} data-nx-id="${next(role)}"`);
    });
  };

  stamp(/<(h1|h2)\b[^>]*>/gi, "title");
  stamp(/<(h3|h4)\b[^>]*>/gi, "subtitle");
  stamp(/<(p)\b[^>]*>/gi, "text");
  stamp(/<(button)\b[^>]*>/gi, "button");
  // links com cara de botão viram "button"; o resto vira "link"
  out = out.replace(/<a\b[^>]*>/gi, (open) => {
    if (/data-nx-id\s*=/.test(open)) return open;
    const cls = (attr(open, "class") ?? "") + " " + (attr(open, "data-kind") ?? "");
    const role = /btn|button|cta/i.test(cls) ? "button" : "link";
    return open.replace(/^<a/i, `<a data-nx-id="${next(role)}"`);
  });
  stamp(/<(img)\b[^>]*>/gi, "image");

  return out;
}

/** Lê o mapa semântico de um HTML já identificado. */
export function buildSemanticMap(rawHtml: string): SemanticMap {
  const html = ensureSemanticIds(rawHtml);
  const bounds = sectionBounds(html);
  const globalCount: Record<string, number> = {};
  const sections: SemanticSection[] = [];
  const all: SemanticElement[] = [];

  bounds.forEach((b, i) => {
    const region = html.slice(b.start, b.end);
    const role = roleFromTag(b.tag, b.openTag, region, i === 0 || (i === 1 && bounds[0]!.tag === "header"));
    const elements: SemanticElement[] = [];
    const perRole: Record<string, number> = {};

    const elRe = /<([a-z0-9]+)\b[^>]*data-nx-id\s*=\s*["']([^"']+)["'][^>]*>/gi;
    let m: RegExpExecArray | null;
    while ((m = elRe.exec(region)) !== null) {
      const tag = m[1]!.toLowerCase();
      const id = m[2]!;
      if (id === b.id) continue;
      const parts = id.split("-");
      const elRole = parts[parts.length - 2] as ElementRole;
      if (!elRole) continue;
      const idx = (perRole[elRole] = (perRole[elRole] ?? 0) + 1);
      const g = (globalCount[elRole] = (globalCount[elRole] ?? 0) + 1);
      let text = "";
      if (tag !== "img") {
        const closeIdx = region.indexOf(`</${tag}>`, m.index);
        if (closeIdx > -1) text = stripTags(region.slice(m.index, closeIdx));
      } else {
        text = attr(m[0]!, "alt") ?? "";
      }
      elements.push({
        id,
        role: elRole,
        tag,
        index: idx,
        globalIndex: g,
        text: text.slice(0, 220),
        sectionId: b.id,
        sectionRole: role,
        primary: idx === 1,
      });
    }

    const title = elements.find((e) => e.role === "title")?.text ?? "";
    sections.push({
      id: b.id,
      role,
      index: i + 1,
      anchor: attr(b.openTag, "id"),
      title,
      elements,
    });
    all.push(...elements);
  });

  return { html, sections, elements: all };
}

/** Seletor CSS estável para uma seção ou elemento do mapa. */
export const selectorFor = (id: string) => `[data-nx-id="${id}"]`;
