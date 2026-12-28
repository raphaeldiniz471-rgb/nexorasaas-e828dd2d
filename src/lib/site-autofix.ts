// Client-side site autofix + categorized audit.
// Runs in the browser (uses DOMParser). No credits, no AI calls.

export type CheckCategory = "seo" | "performance" | "sharing" | "accessibility";
export type Check = { id: string; label: string; ok: boolean; category: CheckCategory };
export type CategoryScore = { category: CheckCategory; score: number; total: number; passed: number };
export type AuditReport = {
  score: number;
  total: number;
  passed: number;
  checks: Check[];
  categories: CategoryScore[];
};

function parse(html: string): Document {
  return new DOMParser().parseFromString(
    html || "<!doctype html><html><head></head><body></body></html>",
    "text/html",
  );
}
function serialize(doc: Document): string {
  return "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
}

function getBrandName(doc: Document): string {
  const t = doc.querySelector("title")?.textContent?.trim();
  if (t) return t.split(/[—|·\-:]/)[0].trim().slice(0, 40);
  const h1 = doc.querySelector("h1")?.textContent?.trim();
  if (h1) return h1.slice(0, 40);
  return "Nexora Site";
}

function getDescription(doc: Document): string {
  const m = doc.querySelector('meta[name="description"]')?.getAttribute("content");
  if (m && m.trim().length >= 20) return m.trim().slice(0, 160);
  const p = Array.from(doc.querySelectorAll("p"))
    .map((x) => x.textContent?.trim() || "")
    .find((s) => s.length >= 40);
  return (p ?? "Site profissional criado com Nexora.").slice(0, 160);
}

function getBrandColor(doc: Document, html: string): string {
  // try common css var or hex in style
  const css = html.slice(0, 20000);
  const m = css.match(/#([0-9a-f]{6})\b/i);
  if (m) return "#" + m[1];
  return "#7C3AED";
}

/** Build a self-contained 1200x630 SVG data URI for OG image. */
export function buildOgImageDataUri(name: string, color: string, sub?: string): string {
  const safe = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").slice(0, 60);
  const sub2 = safe(sub || "Nexora").slice(0, 80);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#0B1020"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#g)"/>
<circle cx="1050" cy="120" r="220" fill="${color}" opacity="0.25"/>
<circle cx="120" cy="540" r="180" fill="#ffffff" opacity="0.06"/>
<text x="80" y="330" font-family="-apple-system,Segoe UI,Roboto,sans-serif" font-size="84" font-weight="800" fill="#ffffff">${safe(name)}</text>
<text x="80" y="400" font-family="-apple-system,Segoe UI,Roboto,sans-serif" font-size="32" font-weight="500" fill="#ffffff" opacity="0.78">${sub2}</text>
<text x="80" y="560" font-family="-apple-system,Segoe UI,Roboto,sans-serif" font-size="22" font-weight="600" fill="#ffffff" opacity="0.6">mynexora.org</text>
</svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

function ensureMeta(doc: Document, attr: "name" | "property", key: string, content: string) {
  let el = doc.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = doc.createElement("meta");
    el.setAttribute(attr, key);
    doc.head.appendChild(el);
  }
  if (!el.getAttribute("content")) el.setAttribute("content", content);
  return el;
}

export type FixOptions = { coverImageUrl?: string | null; canonicalUrl?: string | null };

export function audit(html: string): AuditReport {
  const doc = parse(html);
  const head = doc.head;
  const has = (sel: string) => !!head.querySelector(sel);
  const titleOk = !!doc.querySelector("title")?.textContent && (doc.querySelector("title")?.textContent || "").trim().length >= 5;
  const descEl = head.querySelector('meta[name="description"]');
  const descOk = !!descEl && (descEl.getAttribute("content") || "").trim().length >= 20;
  const imgs = Array.from(doc.querySelectorAll("img"));
  const imgsAlt = imgs.filter((i) => i.hasAttribute("alt")).length;
  const imgsLazy = imgs.filter((i) => (i.getAttribute("loading") || "").toLowerCase() === "lazy").length;
  const h1 = doc.querySelectorAll("h1").length;
  const h2 = doc.querySelectorAll("h2").length;

  const checks: Check[] = [
    { id: "title", label: "Título da página", ok: titleOk, category: "seo" },
    { id: "desc", label: "Meta description", ok: descOk, category: "seo" },
    { id: "h1", label: "H1 presente", ok: h1 >= 1, category: "seo" },
    { id: "h2", label: "Pelo menos um H2", ok: h2 >= 1, category: "seo" },
    { id: "canonical", label: "Canonical URL", ok: has('link[rel="canonical"]'), category: "seo" },
    { id: "lang", label: "Idioma definido (html lang)", ok: !!doc.documentElement.getAttribute("lang"), category: "seo" },
    { id: "robots", label: "Meta robots", ok: has('meta[name="robots"]'), category: "seo" },

    { id: "og:title", label: "Open Graph título", ok: has('meta[property="og:title"]'), category: "sharing" },
    { id: "og:description", label: "Open Graph descrição", ok: has('meta[property="og:description"]'), category: "sharing" },
    { id: "og:image", label: "Open Graph imagem", ok: has('meta[property="og:image"]'), category: "sharing" },
    { id: "og:type", label: "Open Graph type", ok: has('meta[property="og:type"]'), category: "sharing" },
    { id: "tw:card", label: "Twitter card", ok: has('meta[name="twitter:card"]'), category: "sharing" },
    { id: "tw:image", label: "Twitter image", ok: has('meta[name="twitter:image"]'), category: "sharing" },

    { id: "viewport", label: "Viewport mobile", ok: has('meta[name="viewport"]'), category: "performance" },
    { id: "charset", label: "Charset UTF-8", ok: has("meta[charset]"), category: "performance" },
    { id: "favicon", label: "Favicon", ok: has('link[rel="icon"], link[rel="shortcut icon"]'), category: "performance" },
    { id: "size", label: "Tamanho saudável (<300KB)", ok: html.length < 300_000, category: "performance" },
    { id: "lazy", label: `Imagens lazy (${imgsLazy}/${imgs.length || 0})`, ok: imgs.length === 0 || imgsLazy / imgs.length >= 0.6, category: "performance" },
    { id: "no-lorem", label: "Sem 'lorem ipsum'", ok: !/lorem ipsum/i.test(html), category: "performance" },

    { id: "alt", label: `Imagens com alt (${imgsAlt}/${imgs.length || 0})`, ok: imgs.length === 0 || imgsAlt / imgs.length >= 0.9, category: "accessibility" },
    { id: "buttons", label: "Botões acessíveis", ok: Array.from(doc.querySelectorAll("button")).every((b) => (b.textContent || "").trim().length > 0 || b.getAttribute("aria-label")), category: "accessibility" },
    { id: "links", label: "Links com texto", ok: Array.from(doc.querySelectorAll("a")).every((a) => (a.textContent || "").trim().length > 0 || a.getAttribute("aria-label")), category: "accessibility" },
    { id: "skipnav", label: "Texto descritivo no body", ok: (doc.body.textContent || "").trim().length > 200, category: "accessibility" },
  ];

  const cats: CheckCategory[] = ["seo", "performance", "sharing", "accessibility"];
  const categories: CategoryScore[] = cats.map((category) => {
    const list = checks.filter((c) => c.category === category);
    const passed = list.filter((c) => c.ok).length;
    return { category, total: list.length, passed, score: list.length ? Math.round((passed / list.length) * 100) : 100 };
  });
  const passed = checks.filter((c) => c.ok).length;
  const score = Math.round((passed / checks.length) * 100);
  return { score, total: checks.length, passed, checks, categories };
}

export function autoFix(html: string, opts: FixOptions = {}): { html: string; applied: string[] } {
  const doc = parse(html);
  const applied: string[] = [];
  const head = doc.head;

  if (!doc.documentElement.getAttribute("lang")) {
    doc.documentElement.setAttribute("lang", "pt-BR");
    applied.push("Idioma html lang=pt-BR adicionado");
  }
  if (!head.querySelector("meta[charset]")) {
    const m = doc.createElement("meta");
    m.setAttribute("charset", "UTF-8");
    head.insertBefore(m, head.firstChild);
    applied.push("Charset UTF-8 adicionado");
  }
  if (!head.querySelector('meta[name="viewport"]')) {
    const m = doc.createElement("meta");
    m.setAttribute("name", "viewport");
    m.setAttribute("content", "width=device-width, initial-scale=1");
    head.appendChild(m);
    applied.push("Viewport mobile adicionado");
  }

  const brand = getBrandName(doc);
  const desc = getDescription(doc);
  const color = getBrandColor(doc, html);

  // Title
  let titleEl = doc.querySelector("title");
  if (!titleEl || !(titleEl.textContent || "").trim()) {
    if (!titleEl) {
      titleEl = doc.createElement("title");
      head.appendChild(titleEl);
    }
    titleEl.textContent = brand;
    applied.push("Título da página criado");
  }

  // Description
  const descEl = head.querySelector('meta[name="description"]');
  if (!descEl || !(descEl.getAttribute("content") || "").trim()) {
    if (!descEl) {
      const m = doc.createElement("meta");
      m.setAttribute("name", "description");
      m.setAttribute("content", desc);
      head.appendChild(m);
    } else {
      descEl.setAttribute("content", desc);
    }
    applied.push("Meta description gerada");
  }

  // Robots
  if (!head.querySelector('meta[name="robots"]')) {
    const m = doc.createElement("meta");
    m.setAttribute("name", "robots");
    m.setAttribute("content", "index,follow,max-image-preview:large");
    head.appendChild(m);
    applied.push("Meta robots adicionada");
  }

  // Canonical
  if (!head.querySelector('link[rel="canonical"]')) {
    const l = doc.createElement("link");
    l.setAttribute("rel", "canonical");
    l.setAttribute("href", opts.canonicalUrl || "/");
    head.appendChild(l);
    applied.push("Canonical adicionado");
  }

  // Favicon (SVG dot in brand color)
  if (!head.querySelector('link[rel="icon"], link[rel="shortcut icon"]')) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${color}"/><text x="32" y="42" font-family="sans-serif" font-size="34" font-weight="800" fill="#fff" text-anchor="middle">${brand[0]?.toUpperCase() || "N"}</text></svg>`;
    const href = "data:image/svg+xml;utf8," + encodeURIComponent(svg);
    const l = doc.createElement("link");
    l.setAttribute("rel", "icon");
    l.setAttribute("type", "image/svg+xml");
    l.setAttribute("href", href);
    head.appendChild(l);
    applied.push("Favicon gerado com cor da marca");
  }

  // OG image: cover_image_url > generated SVG
  const ogImage = opts.coverImageUrl || buildOgImageDataUri(brand, color, desc);

  const ensureOg = (prop: string, value: string) => {
    let el = head.querySelector(`meta[property="${prop}"]`) as HTMLMetaElement | null;
    if (!el) {
      el = doc.createElement("meta");
      el.setAttribute("property", prop);
      el.setAttribute("content", value);
      head.appendChild(el);
      applied.push(`${prop} adicionado`);
    } else if (!el.getAttribute("content")) {
      el.setAttribute("content", value);
      applied.push(`${prop} preenchido`);
    }
  };
  const ensureName = (name: string, value: string) => {
    let el = head.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
    if (!el) {
      el = doc.createElement("meta");
      el.setAttribute("name", name);
      el.setAttribute("content", value);
      head.appendChild(el);
      applied.push(`${name} adicionado`);
    } else if (!el.getAttribute("content")) {
      el.setAttribute("content", value);
      applied.push(`${name} preenchido`);
    }
  };

  ensureOg("og:title", brand);
  ensureOg("og:description", desc);
  ensureOg("og:type", "website");
  ensureOg("og:image", ogImage);
  if (opts.canonicalUrl) ensureOg("og:url", opts.canonicalUrl);
  ensureName("twitter:card", "summary_large_image");
  ensureName("twitter:title", brand);
  ensureName("twitter:description", desc);
  ensureName("twitter:image", ogImage);

  // Images: alt + lazy
  let altAdded = 0;
  let lazyAdded = 0;
  doc.querySelectorAll("img").forEach((img, idx) => {
    if (!img.hasAttribute("alt")) {
      img.setAttribute("alt", brand);
      altAdded++;
    }
    if (!img.hasAttribute("loading") && idx > 0) {
      img.setAttribute("loading", "lazy");
      lazyAdded++;
    }
    if (!img.hasAttribute("decoding")) img.setAttribute("decoding", "async");
  });
  if (altAdded) applied.push(`Alt text adicionado em ${altAdded} imagem(ns)`);
  if (lazyAdded) applied.push(`Lazy loading em ${lazyAdded} imagem(ns)`);

  // Buttons / links without text → aria-label
  let ariaAdded = 0;
  doc.querySelectorAll("button, a").forEach((el) => {
    if (!(el.textContent || "").trim() && !el.getAttribute("aria-label")) {
      el.setAttribute("aria-label", brand);
      ariaAdded++;
    }
  });
  if (ariaAdded) applied.push(`aria-label adicionado em ${ariaAdded} elemento(s)`);

  // Remove lorem ipsum
  if (/lorem ipsum/i.test(doc.body.innerHTML)) {
    doc.body.innerHTML = doc.body.innerHTML.replace(/lorem ipsum[^<]*/gi, "");
    applied.push("Texto 'lorem ipsum' removido");
  }

  return { html: serialize(doc), applied };
}
