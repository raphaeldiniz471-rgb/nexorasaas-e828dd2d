import { runGlobalCreativeAudit } from "./src/lib/ui/global-creative-audit.server";
import { buildProjectIntent, landingPlan } from "./src/lib/ui-intent-composer.server";

async function testGalleryRemoval() {
  console.log("=== Testando Remoção da Seção Galeria ===");

  const mockSpec = {
    masterDocument: {
      identity: {
        name: "Nexora Test",
        goal: "Testar remoção da galeria",
        niche: "SaaS",
        description: "Uma plataforma para testes automatizados"
      },
      landing: { enabled: true, elements: ["hero", "benefits", "gallery", "features", "cta"] }
    },
    entities: [{ name: "Produto" }]
  };

  const intent = buildProjectIntent(mockSpec);
  if (!intent) throw new Error("Falha ao construir intent");

  const plan = landingPlan(intent);
  const gallerySections = plan.filter(b => b.kind === "gallery");

  console.log(`Seções do tipo 'gallery' encontradas: ${gallerySections.length}`);

  if (gallerySections.length > 0) {
    console.error("ERRO: Seção 'gallery' ainda está sendo gerada no landingPlan!");
    process.exit(1);
  }

  const allKinds = plan.map(b => b.kind);
  console.log("Seções geradas:", allKinds.join(", "));

  console.log("VEREDITO: Seção Gallery removida com sucesso do Intent Composer.");
}

testGalleryRemoval().catch(err => {
  console.error(err);
  process.exit(1);
});
