import { MasterDocument } from "./master-document.server";
import { ProjectArchitecture } from "./project-architect-brain.server";

// Nova estrutura de arquitetura para Website Multi-página
export type SiteArchitecture = "single_page" | "multi_page" | "hybrid";
export type ProjectType = "website" | "landing_page" | "saas" | "web_app" | "dashboard" | "ecommerce" | "portfolio" | "other";

export function detectProjectType(prompt: string, type: string | null): ProjectType {
  const p = prompt.toLowerCase();
  if (p.includes("site completo") || p.includes("site profissional") || p.includes("site para empresa") || p.includes("site institucional") || (p.includes("site") && !p.includes("landing"))) return "website";
  if (p.includes("landing")) return "landing_page";
  if (p.includes("saas") || p.includes("plataforma")) return "saas";
  if (p.includes("dashboard") || p.includes("painel")) return "dashboard";
  if (p.includes("loja") || p.includes("ecommerce")) return "ecommerce";
  return (type as ProjectType) || "website";
}
