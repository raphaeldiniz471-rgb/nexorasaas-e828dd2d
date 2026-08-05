import { landingPlan, buildProjectIntent } from "./ui-intent-composer.server";

const niches = [
  "imobiliaria", "clinica", "academia", "restaurante", "advocacia", 
  "petshop", "escola", "oficina", "ecommerce", "startup",
  "estetica", "contabilidade", "consultoria", "logistica", "hotel",
  "curso", "eventos", "financas", "rh", "marketing"
];

console.log(`--- VALIDANDO 20 PROJETOS (NICHOS DIFERENTES) ---`);

let totalGalleryCount = 0;
const results = [];

for (const niche of niches) {
  const mockSpec = {
    masterDocument: {
      identity: { name: `SaaS ${niche}`, niche: niche, goal: `Resolver problemas de ${niche}` },
      landing: { enabled: true, elements: ["hero", "gallery", "features", "testimonials", "pricing", "faq", "cta"] }
    },
    entities: [niche.charAt(0).toUpperCase() + niche.slice(1)]
  };

  const intent = buildProjectIntent(mockSpec);
  if (intent) {
    const plan = landingPlan(intent);
    const galleryBlocks = plan.filter(b => 
      ["gallery", "galeria", "image-gallery", "photo-gallery", "media-gallery", "masonry-gallery", "image-grid", "photo-grid"].includes(b.kind.toLowerCase())
    );
    
    if (galleryBlocks.length > 0) {
      console.log(`[FALHA] Nicho ${niche}: encontrou ${galleryBlocks.length} blocos de galeria.`);
    }
    
    totalGalleryCount += galleryBlocks.length;
    results.push({ niche, blocks: plan.map(b => b.kind) });
  }
}

console.log(`\nRelatório Final:`);
console.log(`Total de seções "Galeria" em 20 projetos: ${totalGalleryCount}`);
if (totalGalleryCount === 0) {
  console.log("STATUS: APROVADO - Nenhuma galeria encontrada.");
} else {
  console.log("STATUS: REPROVADO - Galerias remanescentes detectadas.");
  process.exit(1);
}
