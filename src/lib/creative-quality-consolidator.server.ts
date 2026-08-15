import { CreativeDesignState } from "./creative-orchestrator.server";

export interface CreativeQualityScore {
  total: number;
  engines: {
    v29?: number;
    v30?: number;
    v31?: number;
    v32?: number;
    v33?: number;
    v34?: number;
  };
}

export async function consolidateCreativeQualityScore(spec: any, state: CreativeDesignState): Promise<CreativeQualityScore> {
  const engines = {
    v29: spec.scores?.v29 || 80,
    v30: spec.scores?.v30 || 80,
    v31: spec.scores?.v31 || 80,
    v32: spec.scores?.v32 || 80,
    v33: spec.scores?.v33 || 80,
    v34: spec.scores?.v34 || 80,
  };

  // Pesos contextuais V35
  const isSaaS = state.brief.positioning === "premium";
  const weights = isSaaS ? 
    { v29: 0.2, v30: 0.2, v31: 0.1, v32: 0.1, v33: 0.2, v34: 0.2 } :
    { v29: 0.15, v30: 0.15, v31: 0.15, v32: 0.15, v33: 0.2, v34: 0.2 };

  const total = 
    engines.v29 * weights.v29 +
    engines.v30 * weights.v30 +
    engines.v31 * weights.v31 +
    engines.v32 * weights.v32 +
    engines.v33 * weights.v33 +
    engines.v34 * weights.v34;

  return { total, engines };
}
