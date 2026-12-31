import { mergeTools } from "./awareness";
import { guardPlan } from "./blocks/plan-guard";
import { buildChameleonSpec, renderChameleonApp, withAiFields, withDeclaredTabs, pickChameleonBrand } from "./chameleon";
import { extractDeclaredTabs, renderTabbedApp, pickHeaderBrand, unquote, INSTRUCTION } from "./prompt-tabs";
import { readShowcase } from "./site/showcase";
import { siteDesign } from "./site/design";
import { colorHint, readFreeSite } from "./site/free";
import { readIntent } from "./universal-intent";
import { auditFreeSite, renderFreeSite } from "./site/free-render";
import { pickAccentHex } from "./app-blueprint";
/** Single native compiler for websites and the existing application executors. */
import { buildBriefing } from "./core/briefing";
import { auditHtmlLeaks } from "./core/sanitizer";
import type { Briefing } from "./core/types";
import { analyzeLayoutImage, dataUrlToBytes, type Blueprint } from "./vision";
import { parseRequirements } from "./structure";
import { nativeSemanticPlan } from "./saas/semantic-contract";
import { withNativeBusiness } from "./saas/native-business";
import { compileSemanticApp, auditCompiledApp } from "./saas/visual-compiler";
import { parseCatalogIntent, synthesizeCatalog, isPlausibleItem } from "./intent";
import { detectAppKind, appQuestions, renderAppV2, pickListItems } from "./apps";
import { buildModularSpec, renderModularApp } from "./app-modular";
export type { Blueprint } from "./vision";

export type V2Input = { siteSpec?: import("./site/free").FreeSpec; prompt: string; projectName?: string; sessionContext?: string; images?: string[]; userImages?: string[]; blueprint?: Blueprint | null; referenceImage?: string | Uint8Array | null; itemImages?: Record<string, string>; visuals?: import("./apps").AppVisuals | null; entityTables?: Record<string, string> | null; synthesis?: import("./universal/synthesis").UniversalSynthesis; cloud?: { url: string; key: string; app: string; pay?: string | null; guest?: boolean } | null; architect?: import("./architect/spec").ArchitectSpec | null };
export type V2Result =
  | { ok: true; html: string; stages: string[]; repaired?: string[] }
  | { ok: false; reason: string; stages: string[]; questions?: string[] };

export const STORE_NEEDS_PRODUCTS = "Para criar a loja, me informe os produtos que vão ser adicionados nela (nome e preço de cada um). Exemplo:\n\nTerno Slim Fit: R$ 200,00\nTerno Clássico: R$ 190,00";

/** Dados indispensáveis ausentes → perguntas objetivas para o cliente (nunca inventa). */
export function missingInfoV2(input: Pick<V2Input, "prompt" | "projectName" | "sessionContext">): string[] {
  const b = buildBriefing(input.prompt, { projectName: input.projectName, sessionContext: input.sessionContext });
  const q: string[] = [];
  if (!cleanLabel(b.businessName) && !cleanLabel(input.projectName)) q.push("Qual é o nome da empresa/marca que deve aparecer no site?");
  const hasServices = b.serviceFacts.length > 0 || b.services.length > 0;
  const hasContact = !!(b.contacts.whatsapp || b.contacts.phone || b.contacts.email || b.address);
  if (!hasServices) q.push("Quais serviços ou produtos você oferece? (se quiser, informe preços)");
  if (!hasContact) q.push("Qual é o número de WhatsApp (com DDD) ou e-mail para os clientes falarem com você?");
  return q;
}

/** Auto-reparo determinístico: corrige links mortos e remove trechos vazados. */
export function repairHtmlV2(html: string): { html: string; fixes: string[] } {
  const fixes: string[] = [];
  let out = html;
  if (/href="#"|href=""/.test(out)) { out = out.replace(/href="#"|href=""/g, 'href="#contato"'); fixes.push("dead_links"); }
  const leaks = auditHtmlLeaks(out);
  for (const l of leaks) {
    const t = String((l as { text?: string; match?: string }).match ?? (l as { text?: string }).text ?? "").trim();
    if (t && out.includes(t)) { out = out.split(t).join(""); fixes.push("leak"); }
  }
  return { html: out, fixes };
}


export function isEngineV2Active(): boolean {
  return (typeof process !== "undefined" ? process.env?.NEXORA_ENGINE_V2 : "") !== "0";
}

/** Remove rótulos de instrução que vazam para o nome/texto (ex.: "IDENTIDADE"). */
const INSTRUCTION_WORDS = /\b(IDENTIDADE|OBJETIVO|BRIEFING|SEÇÃO|SECAO|ESTRUTURA|PÚBLICO|PUBLICO|CTA|COPY|TOM DE VOZ)\b.*$/i;
export function cleanLabel(raw: string | null | undefined): string {
  return String(raw ?? "").replace(INSTRUCTION_WORDS, "").replace(/[.:;,\-–\s]+$/, "").trim();
}

/** Headline literal do cliente: "título: X", "headline: X" ou frase entre aspas. */
export function pickHeadline(prompt: string): string | null {
  const lab = prompt.match(/(?:t[ií]tulo|headline|chamada)\s*(?:principal)?\s*[:=]\s*["“]?([^\n"”]{6,120})/i);
  if (lab) return lab[1].trim();
  const q = prompt.match(/["“]([^"”\n]{10,120})["”]/);
  return q ? q[1].trim() : null;
}

/** Slogan sem aspas: "use o slogan X e tbm cria..." — corta antes da próxima instrução. */
export function pickSloganV2(prompt: string): [string, string] | null {
  const m = prompt.match(/\bslogan\s*(?:de|como|:|é|=)?\s*([^"“\n]{6,200})/i);
  if (!m) return null;
  const cut = m[1].split(/[.;\n]|\s+e\s+(?:tamb[eé]m|tbm|tb)\b|\s+(?:tamb[eé]m|tbm)\s|,\s*(?:e\s+)?(?:cri[ae]|use|coloque|gere|fa[cç]a|com|as|os)\b|\s+(?:cri[ae]|gere|coloque|adicione)\s|\s+(?:roupa|pe[cç]a|item|produto|modelo)\s*\d/i)[0]!.trim().replace(/[,:\-–]+$/, "");
  return cut.length >= 6 ? [m[0], cut] : null;
}

/** Marca de app: "chamada Jl moda, ..." aceita palavras minúsculas até a vírgula/ponto. */
export function pickAppBrandV2(prompt: string): [string, string] | null {
  const q = prompt.match(/\b(?:crie|criar|construa|construir|gere|gerar|fa[çc]a)\s+(?:o|a|um|uma)?\s*(?:app|aplicativo|saas|sistema|plataforma)?\s*["“]([A-Za-zÀ-ú0-9][^"”\n]{1,38})["”]/i);
  if (q) return [q[0], q[1].trim()];
  // "Crie o ApexRevenue: software…" — nome próprio logo após o verbo, fechado por dois-pontos ou travessão.
  const lead = prompt.match(/^\s*(?:[Cc]ri[ea]r?|[Cc]onstru[ai]r?|[Gg]er[ea]r?|[Ff]a[çc]a|[Dd]esenvolva)\s+(?:o|a)\s+([A-ZÀ-Ú][\wÀ-ú&.'-]*(?:\s+[A-ZÀ-Ú0-9][\wÀ-ú&.'-]*){0,3})\s*(?::|\s[—–-]\s)/);
  if (lead?.[1] && !/^(?:site|app|aplicativo|saas|sistema|plataforma|software|loja|painel|projeto|dashboard|crm|erp)$/i.test(lead[1])) return [lead[0], lead[1].trim()];
  const saas = prompt.match(/\b(?:crie|criar|construa|gere)\s+(?:o|um)?\s*saas\s+([A-ZÀ-Ú0-9][^,.;:\n"“”]{1,58})(?=[,.;:\n]|$)/i);
  if (saas?.[1] && !/^(?:para|de|com|que|chamad[oa])\b/i.test(saas[1])) return [saas[0], (saas[1].split(/\s+(?:para|com|que)\s+/i)[0] ?? saas[1]).trim()];
  const m = prompt.match(/chamad[oa]\s+["“]?([A-Za-zÀ-ú0-9][\wÀ-ú&-]*(?:\s+[\wÀ-ú&-]+){0,2})["”]?\s*(?:[,.;\n]|$)/);
  if (!m) return null;
  if (m[1].split(/\s+/).slice(1).some((w) => /^(ela|ele|que|com|de|da|do|e|para|onde|deve|no|na|em|um|uma|vende|venda)$/i.test(w))) return null;
  const name = m[1].split(/\s+/).map((w) => (w.length <= 2 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
  return [m[0], name];
}

/** Nomes dos itens de um app (para gerar fotos antes do render). Vazio se não for app. */
export function appItemNamesV2(input: Pick<V2Input, "prompt" | "projectName" | "sessionContext">): string[] {
  if (!detectAppKind(input.prompt)) return [];
  const b = buildBriefing(input.prompt, { projectName: input.projectName, sessionContext: input.sessionContext });
  const listed = pickListItems(input.prompt).map((x) => x.name);
  if (detectAppKind(input.prompt) === "store" && listed.length) return listed;
  const ci = detectAppKind(input.prompt) === "store" ? parseCatalogIntent(input.prompt) : null;
  if (ci) return synthesizeCatalog(ci).map((x) => x.name);
  const names = b.serviceFacts.map((s) => cleanLabel(s.name)).filter(isPlausibleItem);
  return names.length ? names : listed;
}

/** Pipeline: briefing → sanitização → montagem → portão. Nunca lança. */
const gateOf = (a?: import("./architect/spec").ArchitectSpec | null) => a ? { ...a.allow, digital: a.nature === "digital" } : null;
/** Veredito da IA manda: só comércio/mídia explícitos (preço/carrinho/player) impedem o app pessoal — palavra solta não. */
function hasCommerceVerdict(p: string): boolean {
  const k = detectAppKind(p);
  if (k === "store" || k === "marketplace") return /R\$\s?\d|carrinho|checkout|frete|delivery|card[aá]pio/i.test(p);
  if (k === "media") return /\b(player|spotify|netflix|playlists?)\b|\b(faixas|epis[oó]dios)\s*:/i.test(p);
  return false;
}

/** Itens soltos do pedido (linhas com marcador), fora da linha de abas — semente universal quando a IA renomeia as abas. */
export function promptBullets(prompt: string): string[] {
  return prompt.split(/\r?\n/).filter((l) => /^\s*(?:[-–•*]|\d{1,2}[.)])\s+\S/.test(l) && !/^\s*\W*\s*abas?\b/i.test(l)).map((l) => l.replace(/^\s*(?:[-–•*]|\d{1,2}[.)])\s+/, "").trim()).filter((l) => l.length >= 2 && l.length <= 120).slice(0, 12);
}
/** Shown instead of a website when a SaaS request cannot be compiled; credits are refunded by the caller. */
export const SAAS_NOT_BUILT = "Não consegui montar este sistema e não vou entregar um site no lugar. Seus créditos foram estornados. Envie de novo listando cada cadastro no formato Nome (campo, campo, campo).";

/** Every website is persisted by the same compiler; a failed audit never falls back to an older page. */
function compileWebsite(input: V2Input, b: Briefing, fallbackBrand: string, lead: string, stages: string[]): V2Result {
  const spec = input.siteSpec ? structuredClone(input.siteSpec) : readFreeSite(input.prompt, true);
  if (!spec) return { ok: false, reason: "NEEDS_USER_INPUT", stages, questions: missingInfoV2(input) };
  const sc = readShowcase(input.prompt);
  if (sc && !spec.sections.some((s) => s.kind === "rich")) {
    spec.sections.push({ id: "destaques", title: sc.heading ?? "Destaques", kind: "rich", photo: null, paras: sc.statements, cards: [], show: { items: sc.items, modes: sc.modes } });
    spec.ctas = spec.ctas.length ? spec.ctas : sc.ctas;
  }
  const brand = spec.brand ?? (cleanLabel(input.projectName === "Novo projeto" ? "" : input.projectName) || fallbackBrand);
  let bp = input.blueprint ?? null;
  if (!bp && input.referenceImage) {
    const bytes = typeof input.referenceImage === "string" ? dataUrlToBytes(input.referenceImage) : input.referenceImage;
    bp = bytes ? analyzeLayoutImage(bytes) : null;
    stages.push(bp ? "vision" : "vision_skipped");
  }
  const explicitMode = /tema\s+(?:claro|escuro)|fundo\s+(?:branco|preto|claro|escuro)|dark\s*mode|light\s*mode/i.test(input.prompt);
  if (bp && !explicitMode) spec.dark = bp.theme === "dark";
  if (bp && spec.hero === "auto" && bp.hero.kind === "split") spec.hero = "split";
  spec.accent = spec.accent ?? pickAccentHex(colorHint(input.prompt).replace(/\b(dourad[oa]|pratead[oa]|vermelh[oa]|amarel[oa]|ros[ae]|azul|verde|roxo)s\b/gi, "$1")) ?? bp?.palette.accent ?? null;
  const message = input.prompt.match(/mensagem(?:\s+pronta)?\s*:\s*["“]?([^"”\n]{3,400})/i)?.[1]?.trim() ?? null;
  const html = renderFreeSite(spec, { brand, lead, design: siteDesign(brand, input.prompt, explicitMode && bp && (bp.theme === "dark") !== spec.dark ? null : bp), cover: sc ? null : input.visuals?.hero ?? input.images?.find(Boolean) ?? null, userImages: input.userImages ?? [], contact: { whatsapp: b.contacts.whatsapp ?? null, email: b.contacts.email ?? null, phone: b.contacts.phone ?? null, message, address: cleanLabel(input.prompt.match(/endere[cç]o\s*:\s*([^\n]{6,160})/i)?.[1]) || ((b.address ?? "").length <= 120 ? b.address ?? null : null), hours: b.hoursLines } });
  if (auditFreeSite(html).length || auditHtmlLeaks(html).length) return { ok: false, reason: "INVALID_SITE", stages };
  stages.push("site:free", ...(spec.sections.some((s) => s.kind === "rich") ? ["site:showcase"] : []), "gate");
  return { ok: true, html, stages, repaired: [] };
}

export function runEngineV2(input: V2Input): V2Result {
  const stages: string[] = [];
  try {
    const b = buildBriefing(input.prompt, { projectName: input.projectName, sessionContext: input.sessionContext });
    stages.push("briefing");
    const brand0 = cleanLabel(b.businessName) || cleanLabel(input.projectName === "Novo projeto" ? "" : input.projectName);
    const brand = brand0 || cleanLabel(pickHeaderBrand(input.prompt)) || cleanLabel(input.prompt.match(/\b(?:[Aa]pp|[Aa]plicativo)\s+(?:d[aoe]s?\s+)?([A-ZÀ-Ú][^,.;:\n]{2,40})/)?.[1]?.replace(/\s+(?:tema|com|para|que)\b.*$/i, "")) || "Seu Negócio"; // não bloqueia: o chat pergunta e o projeto é refeito com o nome real
    const lead = cleanLabel(b.offer) && !/\bobjetivo|gerar\b/i.test(b.offer ?? "") ? cleanLabel(b.offer) : "";
    const wa = b.contacts.whatsapp ? `https://wa.me/${b.contacts.whatsapp.replace(/\D/g, "")}` : "";
    const reach = { whatsapp: b.contacts.whatsapp ?? null, email: b.contacts.email ?? null, phone: b.contacts.phone ?? null };
    const it = readIntent(input.prompt); // leitura única: todas as faixas abaixo consultam este veredito
    if (it.site) return compileWebsite(input, b, brand, lead, stages);
    // IA soberana (Agente Arquiteto): app pessoal/digital lido pela IA → nome, abas e cores vêm da ficha; o Camaleão só executa as funções.
    const ar = input.architect;
    // Soberania de SaaS: pedido explícito de SaaS/CRM/sistema de gestão nunca é sequestrado por app pessoal/Camaleão/rotina.
    const saasLock = it.kind === "saas";
    if (!saasLock && ar && ar.nature === "digital" && (["notes", "tasks", "reading", "finance", "study", "other"].includes(ar.kind) || (ar.kind === "routine" && (it.tabsDeclared || ar.tabs.length >= 2))) && !hasCommerceVerdict(input.prompt) && (ar.kind !== "other" || it.chameleon || (ar.fields?.length ?? 0) >= 2)) {
      stages.push("app:chameleon-ai");
      const hint = ({ finance: "gastos", notes: "notas", tasks: "tarefas", reading: "livros", study: "notas" } as Record<string, string>)[ar.kind] ?? "";
      const named = pickAppBrandV2(input.prompt);
      const name = cleanLabel(ar.appName) || (named ? named[1].trim() : pickChameleonBrand(input.prompt) ?? (brand0 || "Meu App"));
      let spec = buildChameleonSpec(`${input.prompt}\n${hint}`, name);
      spec = withAiFields(spec, ar.fields ?? [], ar.categories ?? []);
      if (ar.tabs.length >= 2) { const dt = extractDeclaredTabs(input.prompt); const k = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); const tl = ar.tabs.map((t, i) => ({ title: t.name, lines: (dt.find((d) => k(d.title) === k(t.name)) ?? dt.find((d) => k(d.title).includes(k(t.name)) || k(t.name).includes(k(d.title))) ?? (dt.length === ar.tabs.length ? dt[i] : undefined))?.lines ?? [] })); if (!tl.some((t) => t.lines.length)) { const bl = promptBullets(input.prompt); const tg = tl.find((t) => !/^in[ií]cio$|perfil|conta|config|ajuste/i.test(k(t.title))) ?? tl[0]; if (bl.length && tg) tg.lines = bl; } spec = withDeclaredTabs(spec, tl); }
      const lum = (h: string) => { const x = h.replace("#", ""); const f = x.length === 3 ? x.split("").map((c) => c + c).join("") : x.slice(0, 6); const n = parseInt(f, 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; };
      const accent = ar.theme.colors.find((c) => { const l = lum(c); return l > 60 && l < 215; });
      const bg = ar.theme.colors.find((c) => ar.theme.mode === "dark" ? lum(c) < 40 : lum(c) > 235);
      spec = { ...spec, brand: name, theme: ar.theme.mode, ...(accent ? { color: accent } : {}), ...(bg ? { bg } : {}), hero: input.visuals?.hero ?? input.images?.find(Boolean) ?? null, img: input.itemImages ?? {}, ...(ar.vocab ? { ux: ar.vocab } : {}), tools: mergeTools(ar.tools, spec.tools ?? []) };
      spec = { ...spec, plan: guardPlan(ar.plan, { tabs: spec.tabs, fields: spec.fields, tools: spec.tools, prompt: input.prompt }) };
      const html = renderChameleonApp(spec);
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    // Soberania do prompt: abas declaradas mandam — nenhuma palavra solta de nicho anula a estrutura pedida.
    // Abas declaradas + utilitário pessoal: as abas do usuário ganham o motor funcional do Camaleão (criar/editar/apagar).
    if (!saasLock && it.app && it.tabsDeclared && !it.kind && it.chameleon) {
      stages.push("app:chameleon-tabs");
      const named = pickAppBrandV2(input.prompt);
      const spec = { ...withDeclaredTabs(buildChameleonSpec(input.prompt, named ? named[1].trim() : pickChameleonBrand(input.prompt) ?? (brand0 || "Meu App")), extractDeclaredTabs(input.prompt)), hero: input.visuals?.hero ?? input.images?.find(Boolean) ?? null, img: input.itemImages ?? {} };
      const html = renderChameleonApp(spec);
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    if (!saasLock && it.app && it.tabsDeclared) {
      stages.push("app:tabs");
      const named = pickAppBrandV2(input.prompt);
      const html = renderTabbedApp(named ? named[1].trim() : pickHeaderBrand(input.prompt) ?? brand, input.prompt, extractDeclaredTabs(input.prompt), input.visuals?.hero ?? input.images?.find(Boolean) ?? null, input.itemImages ?? {}, gateOf(input.architect));
      if (auditHtmlLeaks(html).length) return { ok: false, reason: "LEAK", stages };
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    // APLICATIVO de qualquer nicho sem molde dedicado → app modular (nunca landing page).
    if (!saasLock && it.modular) {
      stages.push("app:modular");
      const named = pickAppBrandV2(input.prompt) ?? input.prompt.match(/chamad[oa]\s+["“]?([A-ZÀ-Ú0-9][\wÀ-ú0-9&-]*(?:\s+[A-ZÀ-Ú0-9][\wÀ-ú0-9&-]*){0,2})/);
      const slogan = input.prompt.match(/(?:faixa|slogan|frase)\s*:?\s*["“]([^"”]{6,160})["”]/i) ?? pickSloganV2(input.prompt);
      const html = renderModularApp(buildModularSpec(input.prompt, named ? named[1].trim() : brand, slogan ? cleanLabel(slogan[1]) : lead), { hero: input.visuals?.hero ?? input.images?.find(Boolean) ?? null, cloud: input.cloud ? { url: input.cloud.url, key: input.cloud.key, app: input.cloud.app } : null });
      if (auditHtmlLeaks(html).length) return { ok: false, reason: "LEAK", stages };
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    const kind = it.kind;
    // Aplicativo sem rotina, sem molde e sem abas declaradas: app de telas a partir do próprio texto (nunca rotina forçada).
    // Molde Camaleão: utilitário pessoal sem comércio vira coleção funcional (busca, criar/editar, categorias).
    if (!kind && it.app && it.chameleon) {
      stages.push("app:chameleon");
      const named = pickAppBrandV2(input.prompt);
      const html = renderChameleonApp({ ...buildChameleonSpec(input.prompt, named ? named[1].trim() : pickChameleonBrand(input.prompt) ?? (brand0 || "Meu App")), hero: input.visuals?.hero ?? input.images?.find(Boolean) ?? null, img: input.itemImages ?? {} });
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    if (!kind && it.app) {
      stages.push("app:screens");
      const named = pickAppBrandV2(input.prompt);
      const lines = input.prompt.split(/\r?\n|(?<=[.!?])\s+/).map((s) => unquote(s).replace(/\*\*/g, "").replace(/^[\s\-–•*>]+/, "").trim()).filter((s) => s.length >= 8 && !INSTRUCTION.test(s) && !/\b(cor(?:es)?|estilo|design|visual|paleta|fonte|layout)\b|#[0-9a-f]{3,8}\b/i.test(s));
      const priced = lines.filter((l) => /R\$\s?\d/.test(l));
      const tabs = [{ title: "Início", lines: lines.filter((l) => !priced.includes(l)).slice(0, 8) }];
      if (priced.length) tabs.push({ title: "Catálogo", lines: priced });
      tabs.push({ title: "Perfil", lines: [] });
      const html = renderTabbedApp(named ? named[1].trim() : pickHeaderBrand(input.prompt) ?? brand, input.prompt, tabs, input.visuals?.hero ?? input.images?.find(Boolean) ?? null, input.itemImages ?? {}, gateOf(input.architect));
      if (auditHtmlLeaks(html).length) return { ok: false, reason: "LEAK", stages };
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    if (kind) {
      stages.push(`app:${kind}`);
      // Subtítulo de SaaS: a proposta escrita no prompt ("SaaS X para gestão hospitalar"), nunca nome de plano.
      const sub = input.prompt.match(/chamad[oa]\s+["“]?[^\s,."”]+["”]?\s*,?\s*((?:para|de|um|uma)?\s*[^.\n]{8,140})/i);
      const slogan = input.prompt.match(/(?:faixa|slogan|frase)\s*:?\s*["“]([^"”]{6,160})["”]/i) ?? pickSloganV2(input.prompt);
      const lead2 = slogan ? cleanLabel(slogan[1]) : sub && kind !== "store" ? cleanLabel(sub[1].replace(/^(de|um|uma)\s+/i, "")) : "";
      const listed = kind === "store" ? pickListItems(input.prompt) : [];
      const ci = kind === "store" && !listed.length ? parseCatalogIntent(input.prompt) : null;
      const items = listed.length ? listed : ci ? synthesizeCatalog(ci) : b.serviceFacts.filter((s) => cleanLabel(s.name)).map((s) => ({ name: cleanLabel(s.name), price: s.price ? String(s.price) : null, description: s.description ?? null })).filter((x) => isPlausibleItem(x.name));
      if (!items.length) items.push(...pickListItems(input.prompt));
      // Loja sem nenhum produto identificável: nunca cria produto-reserva; o chat pede a lista.
      if (kind === "store" && !items.length) return { ok: false, reason: "NEEDS_PRODUCTS", stages, questions: [STORE_NEEDS_PRODUCTS] };
      for (const it of items as Array<{ name: string; image?: string | null }>) it.image = input.itemImages?.[it.name] ?? null;
      const questions = appQuestions(kind, items);
      void questions; // perguntas não bloqueiam: seguem no chat
      const named = pickAppBrandV2(input.prompt) ?? input.prompt.match(/chamad[oa]\s+["“]?([A-ZÀ-Ú0-9][\wÀ-ú0-9&-]*(?:\s+[A-ZÀ-Ú0-9][\wÀ-ú0-9&-]*){0,2})/);
      const appBrand = named ? named[1].trim() : brand;
      if (kind === "saas") {
        // Repair ladder: full business contract first, then the plain record contract; a SaaS request never degrades to a website.
        const base = nativeSemanticPlan({ ...parseRequirements(input.prompt), ...(input.entityTables ? { tables: input.entityTables } : {}) }, input.prompt);
        for (const [i, make] of [() => withNativeBusiness(base, input.prompt), () => base].entries()) {
          try {
            const plan = make(), html = compileSemanticApp({ brand: appBrand, prompt: input.prompt, plan, cover: input.visuals?.hero ?? input.images?.find(Boolean) ?? null });
            if (!html || auditCompiledApp(html, plan, input.prompt).length) continue;
            stages.push("saas:compiled", "gate");
            return { ok: true, html, stages, repaired: i ? ["saas:contrato-simples"] : [] };
          } catch { /* next rung */ }
        }
        return { ok: false, reason: "INVALID_SAAS_CONTRACT", stages, questions: [SAAS_NOT_BUILT] };
      }
      const html = renderAppV2({ kind, brand: appBrand, lead: lead2 ? lead2.charAt(0).toUpperCase() + lead2.slice(1) : (items.some((x) => x.name === lead) ? "" : lead), items, wa, cloud: input.cloud, copy: null, structure: null, visuals: input.visuals ?? null, prompt: input.prompt });
      if (auditHtmlLeaks(html).length) return { ok: false, reason: "LEAK", stages };
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    // No application matched: even a brief business request uses the modern website compiler.
    return compileWebsite(input, b, brand, lead, stages);
  } catch (e) {
    return { ok: false, reason: `CRASH:${(e as Error)?.message ?? "?"}`, stages };
  }
}
// Public, pure contract shared by the universal project-building lanes.
export { buildProjectContract } from "./universal/project-contract";
export type { ProjectContract, ProjectArchetype } from "./universal/project-contract";

export { runParallelOrchestrator, type OrchestratorOutput, type RunOrchestrationInput } from "./universal/orchestrator";
export {resolveArtDirection,type ArtDirectionSpec} from "./universal/art-direction";
export {compileGenerativeInterface} from "./universal/generative-compiler";
export {inspectVisualIntegrity,type VisualInspectionResult} from "./universal/visual-inspector";
