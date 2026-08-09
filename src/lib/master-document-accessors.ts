/**
 * NEXORA — Acessors do Documento Mestre.
 *
 * ÚNICA API que os cérebros devem usar para ler dados do briefing.
 * Proibido chamar parseBriefing/regex sobre o prompt bruto.
 */
import type { MasterDocument } from "./master-document.server";
import type { Briefing } from "./saas-landing-copywriter.server";

export type Md = MasterDocument;

/** B10 — Authority: Versão oficial do Master Document para auditoria. */
export const getMdVersion = (m: Md) => (m as any).version || 1;
export const getMdChecksum = (m: Md) => (m as any).checksum || null;

export function extractMasterDocument(spec: unknown): Md | null {
  const md = (spec as { masterDocument?: Md } | null)?.masterDocument;
  if (!md || typeof md !== "object") return null;
  if (!(md as Md).identity || !(md as Md).features) return null;
  return md as Md;
}

export function assertMasterDocument(md: Md | null | undefined, agent: string): asserts md is Md {
  if (!md) throw new Error(`MASTER_DOCUMENT_REQUIRED:${agent}`);
}

// -- Acessors puros --------------------------------------------------------

/** ORIGINAL_USER_PROMPT — prompt integral do usuário (fonte soberana). */
export const getSourcePrompt = (m: Md) => m.meta?.sourcePrompt ?? "";
export const getName = (m: Md) => m.identity.name ?? "";
export const getSlogan = (m: Md) => m.identity.slogan ?? "";
export const getNiche = (m: Md) => m.identity.niche ?? m.identity.type ?? "";
export const getGoal = (m: Md) => m.identity.goal ?? "";
export const getProblem = (m: Md) => m.identity.problem ?? "";
export const getAudience = (m: Md) => m.identity.audience ?? "";
export const getDescription = (m: Md) => m.identity.description ?? "";
export const getBusiness = (m: Md) => m.identity.business ?? "";
export const getModules = (m: Md) => m.features.modules.slice();
export const getCustomModules = (m: Md) => m.features.custom ?? "";
export const getRoles = (m: Md) => m.users.profiles.slice();
export const getDashboards = (m: Md) => m.dashboards.slice();
export const getIntegrations = (m: Md) => m.integrations.map((i) => i.service);
export const getAutomations = (m: Md) => m.rules.automations.slice();
export const getAiFeatures = (m: Md) => m.rules.ai.slice();
export const getDesignStyles = (m: Md) => m.branding.styles.slice();
export const getPalette = (m: Md) => m.branding.palette ?? "";
export const getTypography = (m: Md) => m.branding.typography ?? "";
export const getLandingEnabled = (m: Md) => m.landing.enabled;
export const getLandingPages = (m: Md) => m.landing.pages.slice();
export const getLandingElements = (m: Md) => m.landing.elements.slice();

// -- Adapters (compatibilidade) -------------------------------------------

/**
 * Converte MasterDocument no formato Briefing consumido pelo copywriter.
 * NÃO usa prompt — apenas o Documento Mestre.
 */
export function briefingFromMasterDocument(m: Md): Briefing {
  const styles = getDesignStyles(m);
  const s = styles.map((x) => x.toLowerCase()).join(" | ");
  let tone: string = "moderno";
  if (/premium|luxo|sofistic|elegante/.test(s)) tone = "premium";
  else if (/corporat|instituc|serio/.test(s)) tone = "corporativo";
  else if (/tech|tecnol|futur|dark|neon/.test(s)) tone = "tecnológico";
  else if (/minimal|clean|limpo/.test(s)) tone = "minimalista";
  else if (/jovem|vibrante|colorido|casual|descontra/.test(s)) tone = "jovem";
  else if (/inovad|disruptiv/.test(s)) tone = "inovador";

  const modules = getModules(m);
  const automations = getAutomations(m);
  const aiFeatures = getAiFeatures(m);
  const custom = getCustomModules(m);
  const diffs: string[] = [];
  if (custom) diffs.push(...custom.split(/[.;\n]/).map((v) => v.trim()).filter((v) => v.length > 3));
  for (const a of aiFeatures) diffs.push(`IA: ${a}`);
  for (const a of automations.slice(0, 3)) diffs.push(`Automação: ${a}`);

  return {
    name: getName(m),
    slogan: getSlogan(m) === "IA_GERA" ? "" : getSlogan(m),
    description: getDescription(m),
    problem: getProblem(m),
    goal: getGoal(m),
    audience: getAudience(m),
    business: getBusiness(m),
    modules,
    customModules: custom,
    differentials: Array.from(new Set(diffs)).slice(0, 6),
    designStyles: styles,
    palette: getPalette(m),
    typography: getTypography(m),
    automations,
    aiFeatures,
    integrations: getIntegrations(m),
    tone,
    niche: getNiche(m),
  };
}
