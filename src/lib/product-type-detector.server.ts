import { MasterDocument } from "./master-document.server";

export type ProductType = 
  | "MARKETING_EXPERIENCE"
  | "SAAS_PRODUCT"
  | "DASHBOARD"
  | "E-COMMERCE"
  | "SERVICE_PLATFORM"
  | "CONTENT_PLATFORM"
  | "OTHER_DIGITAL_PRODUCT";

/**
 * NEXORA V36 — PRODUCT TYPE DETECTION.
 * Baseado no Business Design DNA e no briefing do MasterDocument.
 */
export function detectProductType(md: MasterDocument): ProductType {
  const identity = md.identity;
  const features = md.features;
  const intent = (md as any).projectIntent || identity.type;
  
  const raw = [
    intent,
    identity.name,
    identity.niche,
    identity.description,
    identity.goal,
    identity.problem,
    features.custom
  ].filter(Boolean).join(" ").toLowerCase();

  // 1. E-COMMERCE (Sinais fortes: loja, venda, produto físico, estoque, carrinho)
  if (intent === "ecommerce" || /loja|venda|carrinho|estoque|checkout|e-commerce|shopify|pagamento/i.test(raw)) {
    return "E-COMMERCE";
  }

  // 2. DASHBOARD / ADMIN (Sinais: painel, admin, gestão interna, monitoramento)
  if (intent === "dashboard" || intent === "internal" || /admin|painel|dashboard|gest[ãa]o interna|backoffice|monitoramento/i.test(raw)) {
    return "DASHBOARD";
  }

  // 3. SERVICE PLATFORM (Sinais: agendamento, reserva, serviços, booking)
  if (/agendamento|reserva|booking|marcar hor[áa]rio|prestadores|servi[çc]os/i.test(raw)) {
    return "SERVICE_PLATFORM";
  }

  // 4. CONTENT PLATFORM (Sinais: blog, notícias, curso, lms, vídeo, streaming)
  if (/blog|not[íi]cias|artigos|conte[úu]do|curso|ead|lms|v[íi]deo|streaming/i.test(raw)) {
    return "CONTENT_PLATFORM";
  }

  // 5. SAAS PRODUCT (Sinais: b2b, ferramenta, sistema de gestão, automação, produtividade)
  // Geralmente o fallback para sistemas complexos que não são apenas admin
  if (intent === "saas" || intent === "application" || /sistema|plataforma|ferramenta|gest[ãa]o|automatiza[çc][ãa]o|produtividade|b2b/i.test(raw)) {
    return "SAAS_PRODUCT";
  }

  // 6. MARKETING EXPERIENCE (Landing pages, sites institucionais)
  if (intent === "web" || md.landing.enabled || /landing page|site institucional|marketing|divulga[çc][ãa]o/i.test(raw)) {
    return "MARKETING_EXPERIENCE";
  }

  return "OTHER_DIGITAL_PRODUCT";
}
