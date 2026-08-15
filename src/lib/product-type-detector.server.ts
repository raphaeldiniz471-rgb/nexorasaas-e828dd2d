import { MasterDocument } from "./master-document.server";

export type ProductType = 
  | "INSTITUTIONAL_WEBSITE"
  | "MARKETING_LANDING"
  | "SAAS_PRODUCT"
  | "WEB_APPLICATION"
  | "DASHBOARD"
  | "ECOMMERCE"
  | "PORTFOLIO"
  | "SERVICE_BUSINESS"
  | "RESTAURANT"
  | "CLINIC"
  | "OTHER";

/**
 * NEXORA V36/V37 — PRODUCT TYPE DETECTION HARDENING.
 * Detecta o tipo real do produto garantindo a separação entre Website e SaaS.
 */
export function detectProductType(md: MasterDocument): ProductType {
  const identity = md.identity;
  const projectType = (md.identity as any).projectType;
  const siteArchitecture = (md.identity as any).siteArchitecture;
  
  const raw = [
    identity.name,
    identity.niche,
    identity.description,
    identity.goal,
    identity.problem,
    md.features.custom,
    md.meta.sourcePrompt
  ].filter(Boolean).join(" ").toLowerCase();

  // PRIORIDADE 1: MasterDocument Explicit Intent (Regra 2)
  if (projectType === "website" && siteArchitecture === "multi_page") {
    // Regra de Prioridade: Evitar colapso para SaaS se for site completo de negócio local
    const isSaaS = /plataforma|software|ferramenta|gestão de usuários|b2b/i.test(raw) && 
                   !/barbearia|clínica|restaurante|agência|advocacia|escritório|studio|estúdio/i.test(raw);
    if (!isSaaS) return "INSTITUTIONAL_WEBSITE";
  }
  
  if (projectType === "landing_page") return "MARKETING_LANDING";

  // PRIORIDADE 2: Detecção por Nicho/Padrão
  if (/loja|venda|e-commerce|shopify/i.test(raw)) return "ECOMMERCE";
  if (/barbearia|salao|salão/i.test(raw)) return "SERVICE_BUSINESS";
  if (/clínica|medico|médico|odont/i.test(raw)) return "CLINIC";
  if (/restaurante|cardápio|gastronomia/i.test(raw)) return "RESTAURANT";
  if (/portfólio|meus trabalhos|freelancer/i.test(raw)) return "PORTFOLIO";

  // PRIORIDADE 3: Aplicação/Dashboard
  if (identity.type === "dashboard" || /admin|painel|monitoramento/i.test(raw)) return "DASHBOARD";
  if (identity.type === "application" || /app|aplicativo/i.test(raw)) return "WEB_APPLICATION";
  
  // Fallback SaaS se houver complexidade detectada
  if (identity.type === "saas" || /saas|plataforma|ferramenta|sistema/i.test(raw)) return "SAAS_PRODUCT";

  return "OTHER";
}
