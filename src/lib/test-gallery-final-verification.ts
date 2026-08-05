import { landingPlan, buildProjectIntent } from "./ui-intent-composer.server";

const mockIntent = {
  name: "Nexora Test",
  goal: "Testar remoção de galeria",
  problem: "Galeria indesejada",
  audience: "Desenvolvedores",
  description: "Um teste unitário para garantir que galeria não existe mais",
  business: "Software",
  niche: "Tecnologia",
  modules: ["Módulo 1", "Módulo 2"],
  automations: [],
  ai: [],
  integrations: [],
  roles: ["Admin"],
  dashboards: ["Main"],
  landingEnabled: true,
  landingElements: [],
  styles: [],
  palette: "blue",
  typography: "sans",
  entities: ["Produto"],
  kpis: []
};

const plan = landingPlan(mockIntent as any);
const hasGallery = plan.some(b => b.kind === 'gallery');

if (hasGallery) {
  console.error("❌ ERRO: A seção 'gallery' ainda foi gerada no landingPlan!");
  process.exit(1);
} else {
  console.log("✅ SUCESSO: Nenhuma seção 'gallery' encontrada no landingPlan.");
}

const entityLayout = buildProjectIntent({
  masterDocument: { identity: { name: "Test" } },
  entities: [{ name: "Foto" }]
});
// O teste aqui é manual via inspeção se necessário, mas o script valida o plano.
