/**
 * CONTENT_PRESERVATION_CHECK.
 *
 * Compara o PEDIDO ORIGINAL com o SITE GERADO e detecta informação explícita
 * que se perdeu no caminho (extração, filtros, fallback). O que estiver
 * faltando é reincorporado antes de finalizar — nada some em silêncio.
 */
import { extractRequirements } from "./requirements";
import { parseAddress, parseHours, parseServiceFacts, parseTestimonials } from "./facts";
import { normalizeForMatch } from "./user-content";

export type PreservationItem = {
  kind:
    | "service"
    | "product"
    | "price"
    | "differential"
    | "contact"
    | "whatsapp"
    | "phone"
    | "email"
    | "address"
    | "hours"
    | "link"
    | "cta"
    | "testimonial"
    | "brand"
    | "text";
  value: string;
  /** 1 = crítico (dado comercial), 2 = importante, 3 = complementar. */
  priority: 1 | 2 | 3;
};

export type PreservationReport = {
  version: "NGE_PRESERVATION_V1";
  checked: number;
  missing: PreservationItem[];
  ok: boolean;
  coverage: number;
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function visibleText(html: string): string {
  return normalizeForMatch(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  );
}

/** Tudo o que o usuário informou explicitamente, sem qualquer limite de itens. */
export function collectUserContent(prompt: string): PreservationItem[] {
  const req = extractRequirements(prompt);
  const items: PreservationItem[] = [];
  const add = (
    kind: PreservationItem["kind"],
    value: string | null | undefined,
    priority: PreservationItem["priority"],
  ) => {
    const v = (value ?? "").trim();
    if (v.length > 1) items.push({ kind, value: v, priority });
  };

  add("brand", req.brandName, 1);
  for (const s of req.services) {
    add("service", s.name, 1);
    add("price", s.price, 1);
  }
  for (const p of req.products) add("product", p, 1);
  for (const s of parseServiceFacts(prompt)) {
    add("service", s.name, 1);
    add("price", s.price, 1);
  }
  add("whatsapp", req.contacts.whatsapp, 1);
  add("phone", req.contacts.phone, 1);
  add("email", req.contacts.email, 1);
  add("contact", req.contacts.instagram, 2);
  for (const line of parseAddress(prompt)) add("address", line, 2);
  for (const line of parseHours(prompt)) add("hours", line, 2);
  for (const l of req.links) add("link", l, 2);
  for (const t of parseTestimonials(prompt)) add("testimonial", `${t.quote} — ${t.author}`, 2);
  add("cta", req.explicit.ctaPrimary, 1);
  add("cta", req.explicit.ctaSecondary, 3);
  add("text", req.explicit.heroTitle, 1);
  add("text", req.explicit.heroSubtitle, 2);
  add("text", req.explicit.slogan, 2);
  add("text", req.location, 2);

  // Dedup por valor normalizado, preservando a maior prioridade.
  const byKey = new Map<string, PreservationItem>();
  for (const it of items) {
    const key = `${it.kind}|${normalizeForMatch(it.value)}`;
    const prev = byKey.get(key);
    if (!prev || it.priority < prev.priority) byKey.set(key, it);
  }
  return Array.from(byKey.values());
}

function present(html: string, text: string, item: PreservationItem): boolean {
  if (item.kind === "link") return html.includes(item.value);
  if (item.kind === "whatsapp" || item.kind === "phone") {
    const digits = item.value.replace(/\D+/g, "");
    return digits.length > 6 && html.replace(/\D+/g, "").includes(digits.replace(/^55/, ""));
  }
  const needle = normalizeForMatch(item.value);
  if (!needle) return true;
  if (text.includes(needle)) return true;
  // Frases longas: aceita a maior parte das palavras presentes.
  const tokens = needle.split(" ").filter((w) => w.length > 3);
  if (tokens.length >= 5) {
    const hits = tokens.filter((w) => text.includes(w)).length;
    return hits / tokens.length >= 0.8;
  }
  return false;
}

export function checkContentPreservation(html: string, prompt: string): PreservationReport {
  const items = collectUserContent(prompt);
  const text = visibleText(html);
  const missing = items.filter((it) => !present(html, text, it));
  return {
    version: "NGE_PRESERVATION_V1",
    checked: items.length,
    missing,
    ok: missing.length === 0,
    coverage: items.length
      ? Number(((items.length - missing.length) / items.length).toFixed(3))
      : 1,
  };
}

const GROUP_TITLE: Record<string, string> = {
  service: "Serviços",
  product: "Produtos",
  price: "Valores",
  differential: "Diferenciais",
  contact: "Contato",
  whatsapp: "WhatsApp",
  phone: "Telefone",
  email: "E-mail",
  address: "Endereço",
  hours: "Horários",
  link: "Links",
  cta: "Próximo passo",
  testimonial: "Depoimentos",
  brand: "Sobre",
  text: "Informações",
};

/** Destino inteligente: cada tipo de informação vai para a seção certa. */
const TARGET_SECTION: Record<string, string> = {
  service: "servicos",
  product: "servicos",
  price: "precos",
  differential: "beneficios",
  contact: "contato",
  whatsapp: "contato",
  phone: "contato",
  email: "contato",
  address: "localizacao",
  hours: "localizacao",
  link: "contato",
  cta: "contato",
  testimonial: "depoimentos",
  brand: "sobre",
  text: "sobre",
};

function itemHtml(it: PreservationItem): string {
  if (it.kind === "link")
    return `<li><a href="${esc(it.value)}" target="_blank" rel="noopener">${esc(it.value)}</a></li>`;
  if (it.kind === "whatsapp") {
    const d = it.value.replace(/\D+/g, "");
    return `<li><a href="https://wa.me/${d}" target="_blank" rel="noopener">WhatsApp ${esc(it.value)}</a></li>`;
  }
  if (it.kind === "phone")
    return `<li><a href="tel:+${it.value.replace(/\D+/g, "")}">${esc(it.value)}</a></li>`;
  if (it.kind === "email") return `<li><a href="mailto:${esc(it.value)}">${esc(it.value)}</a></li>`;
  return `<li>${esc(it.value)}</li>`;
}

function blockFor(group: string, items: PreservationItem[]): string {
  const id = TARGET_SECTION[group] ?? "informacoes";
  // Bloco sem conteúdo real é buraco visual: não é publicado.
  if (!items.some((it) => String(it.value ?? "").trim())) return "";
  return `<section id="${id}-preservado" data-section="${id}" data-nx-preserved="${group}" style="padding:clamp(2rem,5vw,3.5rem) 1.25rem">
  <div style="max-width:var(--container,1160px);margin:0 auto">
    <h2 style="font-family:var(--font-display,inherit);margin:0 0 1rem">${esc(GROUP_TITLE[group] ?? "Informações")}</h2>
    <ul style="list-style:none;margin:0;padding:0;display:grid;gap:.6rem">${items.map(itemHtml).join("")}</ul>
  </div>
</section>`;
}

/**
 * Reincorpora tudo o que se perdeu, agrupado por destino natural.
 * Nunca duplica: só entra o que a verificação apontou como ausente.
 */
export function enforceContentPreservation(
  html: string,
  prompt: string,
): { html: string; report: PreservationReport; restored: string[] } {
  const first = checkContentPreservation(html, prompt);
  if (first.ok || !html) return { html, report: first, restored: [] };

  const groups = new Map<string, PreservationItem[]>();
  for (const it of [...first.missing].sort((a, b) => a.priority - b.priority)) {
    const arr = groups.get(it.kind) ?? [];
    arr.push(it);
    groups.set(it.kind, arr);
  }

  const blocks = Array.from(groups.entries())
    .filter(([kind]) => kind !== "brand" && kind !== "cta")
    .map(([kind, items]) =>
      blockFor(
        kind,
        items.filter((it) => String(it.value ?? "").trim()),
      ),
    )
    .filter(Boolean)
    .join("\n");

  let out = html;
  if (blocks) {
    if (/<footer[\s\S]*?>/i.test(out)) out = out.replace(/<footer/i, `${blocks}\n<footer`);
    else if (/<\/main>/i.test(out)) out = out.replace(/<\/main>/i, `${blocks}\n</main>`);
    else if (/<\/body>/i.test(out)) out = out.replace(/<\/body>/i, `${blocks}\n</body>`);
    else out = `${out}\n${blocks}`;
  }

  const report = checkContentPreservation(out, prompt);
  return { html: out, report, restored: Array.from(groups.keys()) };
}
