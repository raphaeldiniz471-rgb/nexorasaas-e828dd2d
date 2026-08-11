/**
 * Nexora — Blueprint Resolver.
 */
import { classifyProjectIntent, type ProjectIntent } from "./project-intent-classifier";
import { detectNiche, type NicheBlueprint } from "./saas-niche-blueprints";

export type ProjectCategory = "saas" | "marketplace" | "application" | "internal" | "website";

export type SaaSLayer = "marketing" | "auth" | "product";

export type ProjectBlueprint = {
  tipo: string;
  categoria: ProjectCategory;
  nicho: string | null;
  publico: string;
  objetivo: string;
  camadas: string[];
  layers: SaaSLayer[];
  paginas: string[];
  modulos: string[];
  entidades: string[];
  relacionamentos: string[];
  componentesVisuais: string[];
  fluxos: string[];
};

export function detectCategory(prompt: string): ProjectCategory {
  const intent = classifyProjectIntent(prompt);
  if (!intent) return "website";
  if (intent === "ecommerce") return "saas";
  if (intent === "application") return "application";
  if (intent === "website") return "website";
  return intent as ProjectCategory;
}

export function resolveBlueprint(prompt: string): ProjectBlueprint {
  const categoria = detectCategory(prompt);
  const niche: NicheBlueprint | null = detectNiche(prompt);
  
  // 5. NÃO CONFUNDIR APPLICATION COM SAAS - Blueprint simplificado para Application
  if (categoria === "application") {
    return {
      tipo: "Aplicativo",
      categoria: "application",
      nicho: niche?.slug ?? null,
      publico: "Usuários finais",
      objetivo: prompt.slice(0, 100),
      camadas: ["App"],
      layers: ["product"],
      paginas: ["Dashboard", "Perfil", "Configurações"],
      modulos: ["Funcionalidades Core"],
      entidades: ["users", "data_records"],
      relacionamentos: [],
      componentesVisuais: ["app-shell", "data-view"],
      fluxos: ["Acessar aplicativo"],
    };
  }

  // Fallback para SaaS/Web (resumido para evitar erros de tipagem no chassi existente)
  return {
    tipo: categoria === "website" ? "Website" : "SaaS",
    categoria: categoria === "website" ? "website" : "saas",
    nicho: niche?.slug ?? null,
    publico: "Geral",
    objetivo: "Geral",
    camadas: categoria === "website" ? ["Landing"] : ["Landing", "Auth", "App"],
    layers: categoria === "website" ? ["marketing"] : ["marketing", "auth", "product"],
    paginas: [],
    modulos: [],
    entidades: [],
    relacionamentos: [],
    componentesVisuais: [],
    fluxos: [],
  } as any;
}
