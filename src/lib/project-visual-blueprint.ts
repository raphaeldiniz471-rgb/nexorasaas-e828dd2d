/**
 * Nexora — Regra 25: Visual Blueprint obrigatório para landings.
 * Antes de gerar visual, definir style, sections, imageStrategy e layoutRules.
 * O gerador constrói; o Visual Blueprint decide.
 */
import type { ProjectBlueprint } from "./project-blueprint-resolver";

export type VisualSectionKind =
  | "hero" | "benefits" | "features" | "how_it_works" | "trust" | "cta_final";

export type ImageMeta = {
  purpose: string;      // ex: "demonstrar_dashboard"
  section: VisualSectionKind | string;
  context: string;      // ex: "saas_barbearia"
  relationship: string; // ex: "hero-mockup-produto"
};

export type VisualSection = {
  kind: VisualSectionKind;
  layout: string;          // ex: "split-text-mockup", "grid-3-cards", "alternated"
  required: string[];      // itens obrigatórios do bloco
  forbidden?: string[];    // proibições específicas
  images: ImageMeta[];
};

export type VisualBlueprint = {
  style: string;
  sections: VisualSection[];
  imageStrategy: string;
  layoutRules: string[];
};

const REQUIRED_SECTIONS: VisualSectionKind[] = [
  "hero", "benefits", "features", "how_it_works", "trust", "cta_final",
];

/** Constrói o Visual Blueprint a partir do blueprint de produto. */
export function resolveVisualBlueprint(bp: ProjectBlueprint): VisualBlueprint {
  const ctx = bp.nicho ? `saas_${bp.nicho}` : bp.categoria;
  const style =
    bp.categoria === "saas" ? "SaaS moderno — split hero + mockup real do produto"
    : bp.categoria === "marketplace" ? "Marketplace — hero busca + catálogo destacado"
    : bp.categoria === "application" ? "Aplicativo — hero mobile mockup"
    : "Landing editorial";

  const sections: VisualSection[] = [
    {
      kind: "hero",
      layout: "split-text-mockup",
      required: ["titulo", "subtitulo", "cta_criar_conta", "cta_entrar", "mockup_produto"],
      forbidden: ["pessoa_aleatoria", "banner_generico", "imagem_sem_relacao"],
      images: [{ purpose: "demonstrar_dashboard", section: "hero", context: ctx, relationship: "hero-mockup-produto" }],
    },
    {
      kind: "benefits",
      layout: "grid-3-cards",
      required: ["3-6 cards", "cada card: imagem+titulo+descricao", "relacao com funcionalidade"],
      images: [1, 2, 3].map((i) => ({
        purpose: `beneficio_${i}`, section: "benefits", context: ctx, relationship: "card-icone-funcionalidade",
      })),
    },
    {
      kind: "features",
      layout: "alternated-image-text",
      required: ["blocos alternados (img esq / img dir / img esq)", "cada bloco descreve funcionalidade real"],
      forbidden: ["mesmo layout da secao anterior"],
      images: [1, 2, 3].map((i) => ({
        purpose: `funcionalidade_${i}`, section: "features", context: ctx, relationship: `feature-${i}-print-real`,
      })),
    },
    {
      kind: "how_it_works",
      layout: "steps-flow",
      required: ["3 passos numerados", "icones ou mini-imagens", "elementos conectados"],
      images: [1, 2, 3].map((i) => ({
        purpose: `passo_${i}`, section: "how_it_works", context: ctx, relationship: `step-${i}-icon`,
      })),
    },
    {
      kind: "trust",
      layout: "social-proof",
      required: ["depoimentos", "resultados/numeros", "empresas ou indicadores"],
      forbidden: ["imagens_decorativas_sem_funcao"],
      images: [],
    },
    {
      kind: "cta_final",
      layout: "closing-cta",
      required: ["resumo_beneficio", "cta_criar_conta", "elemento_visual_produto"],
      images: [{ purpose: "resumo_produto", section: "cta_final", context: ctx, relationship: "cta-mockup" }],
    },
  ];

  return {
    style,
    sections,
    imageStrategy:
      "Cada imagem tem purpose+section+context+relationship. Imagens nunca empilhadas verticalmente; sem repetição entre seções; sem imagem genérica; toda imagem conecta com o nicho.",
    layoutRules: [
      "Hero = split (texto | mockup)",
      "Benefits = grid",
      "Features = alternado",
      "How it works = fluxo numerado",
      "Trust = prova social",
      "CTA final = fechamento visual",
      "Nunca duas seções seguidas com o mesmo layout",
    ],
  };
}

// ─── Auditoria do Visual Blueprint ─────────────────────────────
export type VisualAudit = {
  ok: boolean;
  visualScore: number;               // 0–100
  missingLayouts: string[];
  wrongImages: string[];
  status: "APPROVED" | "BLOCKED";
  errors: string[];
};

export type GeneratedLanding = {
  sections: { kind: string; layout?: string; images?: ImageMeta[] }[];
};

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Compara o Visual Blueprint com a landing gerada. */
export function auditVisualBlueprintImplementation(
  vbp: VisualBlueprint,
  gen: GeneratedLanding,
): VisualAudit {
  const errors: string[] = [];
  const missingLayouts: string[] = [];
  const wrongImages: string[] = [];

  const genByKind = new Map(gen.sections.map((s) => [norm(s.kind), s]));

  for (const req of REQUIRED_SECTIONS) {
    if (!genByKind.has(norm(req))) {
      missingLayouts.push(req);
      errors.push(`MISSING_SECTION:${req}`);
    }
  }

  // Layout coerente + imagens com metadados coerentes.
  const seenLayouts = new Set<string>();
  for (const s of vbp.sections) {
    const g = genByKind.get(norm(s.kind));
    if (!g) continue;
    if (g.layout && norm(g.layout) !== norm(s.layout)) {
      errors.push(`WRONG_LAYOUT:${s.kind}:esperado=${s.layout}:got=${g.layout}`);
      missingLayouts.push(`${s.kind}:${s.layout}`);
    }
    if (g.layout) {
      if (seenLayouts.has(norm(g.layout))) {
        errors.push(`DUPLICATED_LAYOUT:${s.kind}:${g.layout}`);
      }
      seenLayouts.add(norm(g.layout));
    }
    const imgs = g.images ?? [];
    for (const img of imgs) {
      const missingMeta = !img.purpose || !img.section || !img.context || !img.relationship;
      if (missingMeta) {
        wrongImages.push(`${s.kind}:missing_metadata`);
        errors.push(`IMAGE_META_MISSING:${s.kind}`);
      }
    }
  }

  // Todas as imagens da landing precisam de metadados e não podem repetir purpose entre seções.
  const purposeSeen = new Map<string, string>();
  for (const s of gen.sections) {
    for (const img of s.images ?? []) {
      if (img.purpose) {
        const prev = purposeSeen.get(img.purpose);
        if (prev && prev !== s.kind) {
          wrongImages.push(`repeated:${img.purpose}`);
          errors.push(`IMAGE_REPEATED_BETWEEN_SECTIONS:${img.purpose}`);
        }
        purposeSeen.set(img.purpose, s.kind);
      }
    }
  }

  const totalChecks = REQUIRED_SECTIONS.length + vbp.sections.length;
  const failCount = missingLayouts.length + wrongImages.length;
  const visualScore = Math.max(0, Math.round(100 - (failCount / Math.max(totalChecks, 1)) * 100));
  const approved = errors.length === 0 && visualScore >= 90;

  return {
    ok: approved,
    visualScore,
    missingLayouts,
    wrongImages,
    status: approved ? "APPROVED" : "BLOCKED",
    errors,
  };
}

export const VISUAL_BLUEPRINT_DIRECTIVE = `═══ REGRA 25 — VISUAL BLUEPRINT OBRIGATÓRIO (landings) ═══
Fluxo: Classificador → Blueprint de produto → resolveVisualBlueprint() → auditoria
→ Gerador → auditVisualBlueprintImplementation() → entrega.
Toda landing SaaS possui: hero (split texto+mockup), benefits (grid), features (alternado),
how_it_works (fluxo numerado), trust (prova social), cta_final. Nunca dois layouts iguais em
seções seguidas. Toda imagem tem { purpose, section, context, relationship }. Proibido: pessoa
aleatória no hero, imagem genérica repetida, imagens empilhadas verticalmente, imagem sem
relação com o nicho, imagem para preencher espaço. Aprovação: VisualBlueprint existe &&
seções obrigatórias presentes && imagens seguem estratégia && visualScore >= 90; caso
contrário → BLOCK_DELIVERY / VISUAL_BLUEPRINT_FAILED.`;
