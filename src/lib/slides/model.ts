export type SlideTheme = "editorial" | "corporate" | "classroom" | "pitch";

export type SlideAsset = {
  url: string;
  sourceUrl: string;
  title: string;
  author?: string;
  license?: string;
};

export type SlidePage = {
  id: string;
  layout: "cover" | "statement" | "split" | "image" | "summary";
  eyebrow?: string;
  title: string;
  body?: string;
  bullets?: string[];
  speakerNotes?: string;
  image?: SlideAsset;
};

export type PresentationModel = {
  title: string;
  subtitle: string;
  objective: string;
  audience: string;
  theme: SlideTheme;
  ratio: "16:9" | "4:3";
  slides: SlidePage[];
  createdAt: string;
};

export type PresentationAudit = {
  score: number;
  issues: string[];
  checks: { name: string; passed: boolean }[];
};

export function auditPresentation(model: PresentationModel): PresentationAudit {
  const issues: string[] = [];
  if (model.slides.length < 5) issues.push("A apresentação precisa de pelo menos cinco slides.");
  if (!model.slides.some((slide) => slide.image)) issues.push("Nenhuma imagem relevante foi encontrada.");
  if (model.slides.some((slide) => slide.title.length > 90)) issues.push("Há títulos longos demais para leitura em tela.");
  if (model.slides.some((slide) => (slide.body?.length ?? 0) > 520)) issues.push("Há texto excessivo em um slide.");
  if (new Set(model.slides.map((slide) => slide.image?.url).filter(Boolean)).size !== model.slides.filter((slide) => slide.image).length) issues.push("Uma imagem foi repetida.");
  return {
    score: Math.max(0, 100 - issues.length * 16),
    issues,
    checks: [
      { name: "hierarquia visual", passed: !model.slides.some((slide) => slide.title.length > 90) },
      { name: "densidade de texto", passed: !model.slides.some((slide) => (slide.body?.length ?? 0) > 520) },
      { name: "imagens sem repetição", passed: !issues.includes("Uma imagem foi repetida.") },
      { name: "atribuição de imagens", passed: model.slides.filter((slide) => slide.image).every((slide) => Boolean(slide.image?.sourceUrl)) },
    ],
  };
}