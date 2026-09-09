/**
 * FIDELITY FINAL GATE — a última palavra antes de salvar.
 *
 * Roda DEPOIS de todo o pós-processamento (imagens, paleta, marca, reparos
 * estruturais). O HTML que é salvo é exatamente o HTML que passou por aqui.
 * Se qualquer transformação acontecer depois, o gate roda de novo.
 */
import { primaryCtaHref, type UserRequirements } from "./requirements";

export type FidelityFinding = {
  code:
    | "BRAND_MISSING"
    | "SERVICE_MISSING"
    | "PRICE_MISSING"
    | "CONTACT_MISSING"
    | "LINK_MISSING"
    | "SECTION_MISSING"
    | "SECTION_FORBIDDEN_PRESENT"
    | "CTA_INVALID"
    | "FONT_MISSING"
    | "EXPLICIT_TEXT_MISSING";
  detail: string;
  repairable: boolean;
};

export type FidelityReport = {
  ok: boolean;
  score: number;
  findings: FidelityFinding[];
};

const SECTION_MARKERS: Record<string, RegExp> = {
  services: /servi[çc]os|card[áa]pio|menu|o que fazemos|nossos trabalhos|procedimentos/i,
  pricing: /pre[çc]os|valores|planos|investimento/i,
  gallery: /galeria|portf[óo]lio|nossos registros|nossas fotos/i,
  testimonials: /depoiment|o que dizem|clientes falam|avalia[çc]/i,
  team: /equipe|quem (?:atende|somos)|nossos profissionais/i,
  faq: /faq|d[úu]vidas|perguntas frequentes/i,
  about: /sobre|nossa hist[óo]ria|nossa cozinha|quem somos/i,
  process: /como funciona|processo|etapas|passo a passo/i,
  location: /onde estamos|endere[çc]o|localiza[çc][ãa]o|como chegar|hor[áa]rio/i,
  contact: /contato|fale (?:com|conosco)|entre em contato/i,
  benefits: /diferenciais|por que|vantagens|benef[íi]cios/i,
  blog: /blog|artigos|not[íi]cias/i,
  menu: /card[áa]pio|menu/i,
  hero: /./,
  cta: /./,
  portfolio: /portf[óo]lio|trabalhos/i,
};

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();

function visibleText(html: string): string {
  return norm(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  );
}

function hasSection(html: string, kind: string): boolean {
  const rx = SECTION_MARKERS[kind];
  if (!rx) return true;
  if (new RegExp(`id=["'][^"']*${kind}`, "i").test(html)) return true;
  if (new RegExp(`data-(?:section|kind)=["'][^"']*${kind}`, "i").test(html)) return true;
  const headings = html.match(/<h[1-4][^>]*>([\s\S]{0,160}?)<\/h[1-4]>/gi) ?? [];
  return headings.some((h) => rx.test(h.replace(/<[^>]+>/g, " ")));
}

export function auditFinalFidelity(html: string, req: UserRequirements): FidelityReport {
  const findings: FidelityFinding[] = [];
  const text = visibleText(html);
  const has = (needle: string) => text.includes(norm(needle));

  if (req.brandName && !has(req.brandName)) {
    findings.push({ code: "BRAND_MISSING", detail: req.brandName, repairable: true });
  }
  for (const s of req.services.slice(0, 12)) {
    if (!has(s.name)) findings.push({ code: "SERVICE_MISSING", detail: s.name, repairable: true });
    else if (s.price && !has(s.price.replace(/\s+/g, " "))) {
      findings.push({ code: "PRICE_MISSING", detail: `${s.name} → ${s.price}`, repairable: true });
    }
  }
  if (req.contacts.whatsapp && !html.includes(req.contacts.whatsapp)) {
    findings.push({ code: "CONTACT_MISSING", detail: `WhatsApp ${req.contacts.whatsapp}`, repairable: true });
  }
  if (req.contacts.email && !html.includes(req.contacts.email)) {
    findings.push({ code: "CONTACT_MISSING", detail: req.contacts.email, repairable: true });
  }
  for (const link of req.links.slice(0, 8)) {
    if (!html.includes(link)) findings.push({ code: "LINK_MISSING", detail: link, repairable: false });
  }
  for (const kind of req.requestedSections) {
    if (!hasSection(html, kind)) findings.push({ code: "SECTION_MISSING", detail: kind, repairable: true });
  }
  for (const kind of req.forbiddenSections) {
    if (hasSection(html, kind)) findings.push({ code: "SECTION_FORBIDDEN_PRESENT", detail: kind, repairable: false });
  }
  if (/href=["'](?:\/signup|\/login|\/register|#["'])/i.test(html) && req.ctaChannel !== "anchor") {
    findings.push({ code: "CTA_INVALID", detail: "CTA genérico com destino real disponível", repairable: true });
  }
  for (const font of req.fonts) {
    if (!new RegExp(font.replace(/\s+/g, "[\\s+]"), "i").test(html)) {
      findings.push({ code: "FONT_MISSING", detail: font, repairable: true });
    }
  }
  for (const [key, value] of Object.entries(req.explicit)) {
    if (value && !has(value)) findings.push({ code: "EXPLICIT_TEXT_MISSING", detail: `${key}: ${value}`, repairable: key !== "heroTitle" ? false : true });
  }

  const weight = (f: FidelityFinding) =>
    f.code === "BRAND_MISSING" || f.code === "SECTION_MISSING" || f.code === "EXPLICIT_TEXT_MISSING" ? 12 : 6;
  const score = Math.max(0, 100 - findings.reduce((n, f) => n + weight(f), 0));
  return { ok: findings.length === 0, score, findings };
}

// ── REPAROS CIRÚRGICOS ───────────────────────────────────────────────────────

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function insertBeforeClosingBody(html: string, block: string): string {
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${block}\n</body>`);
  return `${html}\n${block}`;
}

/** Insere a seção no lugar certo da jornada, não no fim por preguiça. */
const JOURNEY_ORDER = [
  "hero",
  "benefits",
  "services",
  "menu",
  "pricing",
  "gallery",
  "portfolio",
  "process",
  "about",
  "team",
  "testimonials",
  "faq",
  "location",
  "contact",
  "cta",
  "blog",
];

function insertSectionInJourney(html: string, kind: string, block: string): string {
  const after = JOURNEY_ORDER.slice(0, JOURNEY_ORDER.indexOf(kind)).reverse();
  for (const prev of after) {
    const rx = new RegExp(`(<section[^>]*(?:id|data-section|data-kind)=["'][^"']*${prev}[^"']*["'][\\s\\S]*?<\\/section>)`, "i");
    if (rx.test(html)) return html.replace(rx, `$1\n${block}`);
  }
  const footer = html.match(/<footer[\s\S]*$/i);
  if (footer) return html.replace(/<footer/i, `${block}\n<footer`);
  return insertBeforeClosingBody(html, block);
}

function sectionMarkup(kind: string, title: string, inner: string): string {
  return `<section id="${kind}" data-section="${kind}" data-nx-repair="fidelity" style="padding:clamp(2.5rem,6vw,4.5rem) 1.25rem">
  <div style="max-width:var(--container,1160px);margin:0 auto">
    <h2 style="font-family:var(--font-display,inherit);margin:0 0 1.25rem">${esc(title)}</h2>
    ${inner}
  </div>
</section>`;
}

function buildSectionFor(kind: string, req: UserRequirements): string | null {
  const href = primaryCtaHref(req);
  switch (kind) {
    case "services":
    case "menu": {
      if (!req.services.length) return null;
      const items = req.services
        .map(
          (s) => `<li style="display:flex;justify-content:space-between;gap:1rem;align-items:baseline;padding:.9rem 0;border-bottom:1px solid var(--border,rgba(0,0,0,.1))">
        <span style="font-weight:600">${esc(s.name)}</span>${s.price ? `<span style="white-space:nowrap">${esc(s.price)}</span>` : ""}
      </li>`,
        )
        .join("\n");
      return sectionMarkup(kind, kind === "menu" ? "Cardápio" : "Serviços", `<ul style="list-style:none;margin:0;padding:0">${items}</ul>`);
    }
    case "pricing": {
      const priced = req.services.filter((s) => s.price);
      if (!priced.length) return null;
      return buildSectionFor("services", { ...req, services: priced });
    }
    case "location": {
      if (!req.location) return null;
      return sectionMarkup("location", "Onde estamos", `<p style="margin:0;font-size:1.05rem">${esc(req.location)}</p>`);
    }
    case "contact": {
      const rows = [
        req.contacts.whatsapp ? `<a href="https://wa.me/${req.contacts.whatsapp}" target="_blank" rel="noopener">WhatsApp</a>` : "",
        req.contacts.phone ? `<a href="tel:+${req.contacts.phone}">Telefone</a>` : "",
        req.contacts.email ? `<a href="mailto:${req.contacts.email}">${esc(req.contacts.email)}</a>` : "",
        req.contacts.instagram ? `<a href="https://instagram.com/${req.contacts.instagram.replace("@", "")}" target="_blank" rel="noopener">${esc(req.contacts.instagram)}</a>` : "",
      ].filter(Boolean);
      if (!rows.length) return null;
      return sectionMarkup(
        "contact",
        "Fale com a gente",
        `<div style="display:flex;flex-wrap:wrap;gap:1rem">${rows.join("")}</div>`,
      );
    }
    case "cta": {
      return sectionMarkup(
        "cta",
        req.explicit.ctaPrimary ? req.explicit.ctaPrimary : "Vamos conversar",
        `<a href="${href}" ${href.startsWith("http") ? 'target="_blank" rel="noopener"' : ""} style="display:inline-block;padding:.9rem 1.6rem;border-radius:var(--radius,10px);background:var(--primary,#111);color:var(--on-primary,#fff);font-weight:600;text-decoration:none">${esc(req.explicit.ctaPrimary ?? "Falar agora")}</a>`,
      );
    }
    default:
      return null;
  }
}

export type RepairResult = { html: string; applied: string[] };

/** Corrige só o que está errado — nunca reconstrói o site inteiro. */
export function repairFinalFidelity(html: string, req: UserRequirements, report: FidelityReport): RepairResult {
  let out = html;
  const applied: string[] = [];

  for (const f of report.findings) {
    if (!f.repairable) continue;

    if (f.code === "SECTION_MISSING") {
      const block = buildSectionFor(f.detail, req);
      if (block) {
        out = insertSectionInJourney(out, f.detail, block);
        applied.push(`section:${f.detail}`);
      }
      continue;
    }

    if (f.code === "SERVICE_MISSING" || f.code === "PRICE_MISSING") {
      if (!applied.includes("section:services") && !applied.includes("services:rebuild")) {
        const block = buildSectionFor("services", req);
        if (block) {
          // Substitui a seção de serviços existente quando ela perdeu os dados reais.
          const rx = /<section[^>]*(?:id|data-section)=["'][^"']*servi[^"']*["'][\s\S]*?<\/section>/i;
          out = rx.test(out) ? out.replace(rx, block) : insertSectionInJourney(out, "services", block);
          applied.push("services:rebuild");
        }
      }
      continue;
    }

    if (f.code === "CONTACT_MISSING") {
      if (!applied.includes("section:contact") && !applied.includes("contact:rebuild")) {
        const block = buildSectionFor("contact", req);
        if (block) {
          out = insertSectionInJourney(out, "contact", block);
          applied.push("contact:rebuild");
        }
      }
      continue;
    }

    if (f.code === "CTA_INVALID") {
      const href = primaryCtaHref(req);
      out = out
        .replace(/href=["'](?:\/signup|\/login|\/register)["']/gi, `href="${href}"`)
        .replace(/(<a[^>]*)href=["']#["']/gi, `$1href="${href}"`);
      applied.push("cta:href");
      continue;
    }

    if (f.code === "FONT_MISSING") {
      const family = f.detail;
      const link = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(
        family,
      ).replace(/%20/g, "+")}:wght@400;600;700&display=swap" rel="stylesheet">`;
      const css = `<style data-nx-font="requested">:root{--font-display:'${family}',system-ui,sans-serif}h1,h2,h3,h4,.display{font-family:'${family}',system-ui,sans-serif}</style>`;
      out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${link}${css}</head>`) : `${link}${css}${out}`;
      applied.push(`font:${family}`);
      continue;
    }

    if (f.code === "BRAND_MISSING" && req.brandName) {
      const brand = esc(req.brandName);
      out = /<title>[\s\S]*?<\/title>/i.test(out)
        ? out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${brand}</title>`)
        : out;
      if (/<h1[^>]*>/i.test(out)) {
        out = out.replace(/<h1([^>]*)>([\s\S]*?)<\/h1>/i, (_m, attrs: string, inner: string) =>
          norm(inner).includes(norm(req.brandName!)) ? `<h1${attrs}>${inner}</h1>` : `<h1${attrs}>${inner}</h1>`,
        );
      }
      if (!visibleText(out).includes(norm(req.brandName))) {
        out = insertSectionInJourney(out, "cta", sectionMarkup("brand", brand, `<p style="margin:0">${brand}</p>`));
      }
      applied.push("brand");
      continue;
    }

    if (f.code === "EXPLICIT_TEXT_MISSING" && f.detail.startsWith("heroTitle:") && req.explicit.heroTitle) {
      out = out.replace(/<h1([^>]*)>[\s\S]*?<\/h1>/i, `<h1$1>${esc(req.explicit.heroTitle)}</h1>`);
      applied.push("hero:title");
    }
  }

  return { html: out, applied };
}

/** Ciclo completo: valida → corrige → valida de novo. Nada é salvo sem passar. */
export function runFinalFidelityGate(
  html: string,
  req: UserRequirements,
  maxAttempts = 2,
): { html: string; report: FidelityReport; repairs: string[]; attempts: number } {
  let current = html;
  let report = auditFinalFidelity(current, req);
  const repairs: string[] = [];
  let attempts = 0;

  while (!report.ok && attempts < maxAttempts) {
    attempts++;
    const fix = repairFinalFidelity(current, req, report);
    if (!fix.applied.length) break;
    current = fix.html;
    repairs.push(...fix.applied);
    report = auditFinalFidelity(current, req);
  }

  return { html: current, report, repairs, attempts };
}
