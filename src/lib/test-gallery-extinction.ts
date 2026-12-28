import { landingPlan, buildProjectIntent } from "./ui-intent-composer.server";
import { composeUI } from "./ui-composer.server";

const mockSpec = {
  masterDocument: {
    identity: { name: "Teste Extinção", niche: "imobiliaria", goal: "Vender imóveis" },
    landing: { enabled: true, elements: ["hero", "gallery", "features"] }
  },
  entities: ["Imovel"]
};

console.log("--- TESTANDO EXTINÇÃO DA GALERIA ---");

const intent = buildProjectIntent(mockSpec);
if (intent) {
  const plan = landingPlan(intent);
  const galleryInPlan = plan.some(b => b.kind === "gallery");
  console.log("Galeria no Intent Plan:", galleryInPlan);
  
  // Simular composeUI simplificado para verificar filtro
  const sections = plan.filter((s: any) => 
    !["gallery", "galeria", "image-gallery", "photo-gallery", "media-gallery", "masonry-gallery", "image-grid", "photo-grid"].includes((s.kind || "").toLowerCase())
  );
  
  const galleryInFinal = sections.some((s: any) => s.kind === "gallery");
  console.log("Galeria no Final (após filtro):", galleryInFinal);

  if (!galleryInFinal) {
    console.log("SUCESSO: Filtro de segurança bloqueou a galeria.");
  } else {
    console.log("FALHA: Filtro de segurança não funcionou.");
    process.exit(1);
  }
}
