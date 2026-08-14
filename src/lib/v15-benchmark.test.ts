import { describe, it, expect, vi } from 'vitest';

// Mock AI calls ANTES de qualquer import que possa disparar lógica complexa
vi.mock('./creative-director.server', () => ({
  runCreativeDirection: vi.fn((bp) => Promise.resolve(bp))
}));

vi.mock('./design-quality-engine', () => ({
  DesignQualityEngine: {
    analyze: vi.fn(() => ({
      score: { total: 95 }
    }))
  }
}));

vi.mock('./blind-design-evaluator', () => ({
  BlindDesignEvaluator: {
    audit: vi.fn(() => ({
      verdict: "AGENCY_QUALITY_CERTIFIED",
      inflationDelta: 0,
      findings: []
    }))
  }
}));

vi.mock('./geometric-structural-forensics-v13', () => ({
  GeometricStructuralForensicsV13: {
    execute: vi.fn(() => Promise.resolve({
      status: "A",
      metrics: { geometricTemplateCollision: 0 }
    }))
  }
}));

import { runCreativeBrain } from './creative-brain.server';
import { CreativeThesisEngine } from './creative-thesis-engine-v15.server';
import { BusinessFitArchitect } from './business-fit-architect-v15.server';

describe('Nexora V15 - Creative Business Fit Benchmark (MOCK AI)', () => {
  const mockMd = {
    identity: {
      name: "Nexora SaaS",
      goal: "Escalar operações de TI",
      business: "SaaS Enterprise",
      niche: "Tecnologia",
      slogan: "IA_GERA",
      problem: "Ineficiência",
      audience: "Gestores de TI",
      description: "Plataforma SaaS"
    },
    features: { modules: ["auth", "db", "api", "billing"] },
    rules: { automations: [], ai: [] },
    integrations: [],
    users: { profiles: [] },
    dashboards: [],
    landing: { enabled: true, elements: [], pages: [] },
    branding: { styles: [], palette: "blue", typography: "inter" },
    meta: { sourcePrompt: "Quero um SaaS enterprise para escalar operações de TI" }
  };

  const mockBriefing = {
    spec: {
      masterDocument: mockMd
    },
    category: "saas",
    variant: "v1"
  };

  it('deve gerar uma Creative Thesis válida', () => {
    const intent = { business: "SaaS", niche: "Tech", goal: "Scale", modules: [], landingElements: [], linkIntent: { intentDetected: false } } as any;
    const thesis = CreativeThesisEngine.generate(intent);
    expect(thesis.businessType).toBeDefined();
    expect(thesis.experienceModel).toBe("product-led");
  });

  it('deve derivar uma Business Architecture adequada', () => {
    const intent = { category: "saas", modules: ["auth", "db", "api", "billing"] } as any;
    const thesis = { experienceModel: "product-led" } as any;
    const arch = BusinessFitArchitect.design(intent, thesis);
    expect(arch.journey).toContain("Produto");
    expect(arch.conversionLogic).toBe("Product-led growth");
  });

  it('deve executar o pipeline V15 sem erros', async () => {
    const bp = await runCreativeBrain(mockBriefing as any);
    expect(bp).toBeDefined();
    expect(bp.identity.brand).toBe("Nexora SaaS");
  });
});
