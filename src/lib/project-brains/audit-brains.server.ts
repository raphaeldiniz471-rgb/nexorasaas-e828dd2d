/**
 * NEXORA — FASE 2 · blocos 34-37 (Responsive, Performance, SEO, Accessibility).
 *
 * Auditorias sobre EVIDÊNCIA REAL: o HTML da versão atual do projeto
 * (`ai_builder_versions`) e as páginas/componentes persistidos.
 * Nada é inventado — o que não existe vira `unavailable`.
 */
import type { Db, BrainReport, Finding } from "./types";
import { report } from "./types";

export type VersionEvidence = {
  versionId: string | null;
  versionNumber: number | null;
  html: string;
  bytes: number;
};

/** Carrega o HTML real da versão corrente (evidência de todas as auditorias). */
export async function loadVersionEvidence(db: Db, projectId: string): Promise<VersionEvidence> {
  const { data } = await db
    .from("ai_builder_versions")
    .select("id, version_number, html")
    .eq("project_id", projectId)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();
  const html = (data?.html as string) ?? "";
  return {
    versionId: (data?.id as string) ?? null,
    versionNumber: (data?.version_number as number) ?? null,
    html,
    bytes: html.length,
  };
}

const countMatches = (html: string, re: RegExp) => (html.match(re) ?? []).length;

/** 34 — RESPONSIVE BRAIN. */
export async function auditResponsive(db: Db, projectId: string): Promise<BrainReport<Record<string, any>>> {
  const ev = await loadVersionEvidence(db, projectId);
  if (!ev.html) return report("responsive", {}, [], ["sem versão renderizada para auditar"]);

  const findings: Finding[] = [];
  const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(ev.html);
  if (!hasViewport) findings.push({ level: "error", code: "NO_VIEWPORT_META", message: "meta viewport ausente" });

  const breakpoints = {
    mobile: countMatches(ev.html, /\b(sm:)/g),
    tablet: countMatches(ev.html, /\b(md:)/g),
    desktop: countMatches(ev.html, /\b(lg:)/g),
    large: countMatches(ev.html, /\b(xl:|2xl:)/g),
  };
  for (const [k, v] of Object.entries(breakpoints)) {
    if (v === 0) findings.push({ level: "warning", code: "NO_BREAKPOINT", message: `nenhuma regra responsiva para ${k}` });
  }

  const fixedWide = countMatches(ev.html, /width:\s*\d{4,}px|w-\[\d{4,}px\]/g);
  if (fixedWide) findings.push({ level: "error", code: "FIXED_WIDTH_OVERFLOW", message: `${fixedWide} elemento(s) com largura fixa > 1000px (overflow provável)` });

  const noWrap = countMatches(ev.html, /whitespace-nowrap/g);
  if (noWrap > 6) findings.push({ level: "warning", code: "TEXT_CLIPPING_RISK", message: `${noWrap} blocos nowrap podem cortar texto no mobile` });

  const overflowHidden = countMatches(ev.html, /overflow-hidden/g);
  return report("responsive", { breakpoints, hasViewport, fixedWide, noWrap, overflowHidden, versionNumber: ev.versionNumber }, findings);
}

/** 35 — PERFORMANCE BRAIN (métricas reais do artefato, sem estimativas fictícias). */
export async function auditPerformance(db: Db, projectId: string): Promise<BrainReport<Record<string, any>>> {
  const ev = await loadVersionEvidence(db, projectId);
  if (!ev.html) return report("performance", {}, [], ["sem versão renderizada para medir"]);

  const findings: Finding[] = [];
  const images = [...ev.html.matchAll(/<img[^>]*>/gi)].map((m) => m[0]);
  const scripts = countMatches(ev.html, /<script\b/gi);
  const styles = countMatches(ev.html, /<style\b/gi);
  const externalRequests = countMatches(ev.html, /(src|href)=["']https?:\/\//gi);
  const inlineBase64 = countMatches(ev.html, /data:image\/[a-z]+;base64,/gi);
  const lazy = images.filter((i) => /loading=["']lazy["']/i.test(i)).length;

  if (ev.bytes > 900_000) findings.push({ level: "warning", code: "HTML_TOO_LARGE", message: `documento com ${(ev.bytes / 1024).toFixed(0)}KB` });
  if (images.length > 3 && lazy / images.length < 0.5)
    findings.push({ level: "warning", code: "NO_LAZY_LOADING", message: `${images.length - lazy} imagens sem lazy loading` });
  if (inlineBase64 > 2) findings.push({ level: "warning", code: "INLINE_BASE64", message: `${inlineBase64} imagens embutidas em base64` });

  return report("performance", {
    htmlBytes: ev.bytes,
    images: images.length,
    lazyImages: lazy,
    scripts,
    styleBlocks: styles,
    externalRequests,
    inlineBase64,
    versionNumber: ev.versionNumber,
  }, findings);
}

/** 36 — SEO BRAIN. */
export async function auditSeo(db: Db, projectId: string): Promise<BrainReport<Record<string, any>>> {
  const ev = await loadVersionEvidence(db, projectId);
  if (!ev.html) return report("seo", {}, [], ["sem versão renderizada para auditar"]);

  const findings: Finding[] = [];
  const title = ev.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? null;
  const description = ev.html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1] ?? null;
  const h1 = countMatches(ev.html, /<h1\b/gi);
  const canonical = /<link[^>]+rel=["']canonical["']/i.test(ev.html);
  const og = countMatches(ev.html, /<meta[^>]+property=["']og:/gi);
  const schema = /application\/ld\+json/i.test(ev.html);
  const images = [...ev.html.matchAll(/<img[^>]*>/gi)].map((m) => m[0]);
  const missingAlt = images.filter((i) => !/\balt=/i.test(i)).length;

  if (!title) findings.push({ level: "error", code: "NO_TITLE", message: "título ausente" });
  else if (title.length > 60) findings.push({ level: "warning", code: "TITLE_TOO_LONG", message: `título com ${title.length} caracteres` });
  if (!description) findings.push({ level: "error", code: "NO_DESCRIPTION", message: "meta description ausente" });
  else if (description.length > 160) findings.push({ level: "warning", code: "DESCRIPTION_TOO_LONG", message: `description com ${description.length} caracteres` });
  if (h1 === 0) findings.push({ level: "error", code: "NO_H1", message: "nenhum H1" });
  if (h1 > 1) findings.push({ level: "warning", code: "MULTIPLE_H1", message: `${h1} H1 na mesma página` });
  if (!canonical) findings.push({ level: "warning", code: "NO_CANONICAL", message: "canonical ausente" });
  if (og < 2) findings.push({ level: "warning", code: "NO_OPEN_GRAPH", message: "Open Graph incompleto" });
  if (!schema) findings.push({ level: "info", code: "NO_SCHEMA", message: "sem JSON-LD" });
  if (missingAlt) findings.push({ level: "warning", code: "IMG_WITHOUT_ALT", message: `${missingAlt} imagens sem alt` });

  return report("seo", { title, description, h1, canonical, openGraphTags: og, schema, images: images.length, missingAlt }, findings,
    ["sitemap.xml e robots.txt são servidos pela infraestrutura de publicação"]);
}

/** 37 — ACCESSIBILITY BRAIN. */
export async function auditAccessibility(db: Db, projectId: string): Promise<BrainReport<Record<string, any>>> {
  const ev = await loadVersionEvidence(db, projectId);
  if (!ev.html) return report("accessibility", {}, [], ["sem versão renderizada para auditar"]);

  const findings: Finding[] = [];
  const htmlLang = /<html[^>]+lang=/i.test(ev.html);
  const inputs = [...ev.html.matchAll(/<input[^>]*>|<textarea[^>]*>|<select[^>]*>/gi)].map((m) => m[0]);
  const unlabeled = inputs.filter((i) => !/aria-label|aria-labelledby|id=/i.test(i)).length;
  const buttons = [...ev.html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/gi)];
  const emptyButtons = buttons.filter((b) => !(b[1] ?? "").replace(/<[^>]+>/g, "").trim() && !/aria-label/i.test(b[0])).length;
  const images = [...ev.html.matchAll(/<img[^>]*>/gi)].map((m) => m[0]);
  const missingAlt = images.filter((i) => !/\balt=/i.test(i)).length;
  const landmarks = countMatches(ev.html, /<(header|nav|main|footer|section|aside)\b/gi);
  const positiveTabIndex = countMatches(ev.html, /tabindex=["']\s*[1-9]/gi);
  const outlineNone = countMatches(ev.html, /outline-none/gi);
  const focusVisible = countMatches(ev.html, /focus-visible:|focus:/gi);

  if (!htmlLang) findings.push({ level: "warning", code: "NO_HTML_LANG", message: "atributo lang ausente no <html>" });
  if (unlabeled) findings.push({ level: "error", code: "INPUT_WITHOUT_LABEL", message: `${unlabeled} campos sem rótulo acessível` });
  if (emptyButtons) findings.push({ level: "error", code: "BUTTON_WITHOUT_NAME", message: `${emptyButtons} botões sem nome acessível` });
  if (missingAlt) findings.push({ level: "warning", code: "IMG_WITHOUT_ALT", message: `${missingAlt} imagens sem alt` });
  if (landmarks === 0) findings.push({ level: "warning", code: "NO_LANDMARKS", message: "nenhum landmark semântico" });
  if (positiveTabIndex) findings.push({ level: "warning", code: "POSITIVE_TABINDEX", message: `${positiveTabIndex} tabindex positivos quebram a ordem de foco` });
  if (outlineNone > focusVisible) findings.push({ level: "warning", code: "FOCUS_REMOVED", message: "foco removido sem substituto visível" });

  return report("accessibility", { htmlLang, inputs: inputs.length, unlabeled, buttons: buttons.length, emptyButtons, missingAlt, landmarks, positiveTabIndex }, findings,
    ["contraste real depende de render — validado no Quality Gate com evidência de render quando disponível"]);
}

export const AuditBrains = { auditResponsive, auditPerformance, auditSeo, auditAccessibility, loadVersionEvidence };
