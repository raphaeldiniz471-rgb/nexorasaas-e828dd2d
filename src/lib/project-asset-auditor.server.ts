/**
 * NEXORA V32 — ASSET RELEVANCE AUDITOR
 * 
 * Validador de qualidade e relevância semântica de assets visuais.
 */
import { AssetConfig, ArtDirectionStrategy } from "./art-direction-engine.server";

export type AssetFinding = {
  code: string;
  reason: string;
  severity: "low" | "medium" | "high";
};

export type AssetAuditResult = {
  status: "APPROVED" | "BLOCK_DELIVERY";
  score: number;
  findings: AssetFinding[];
};

export function auditAssetRelevance(
  strategy: ArtDirectionStrategy,
  assets: any[],
  niche: string
): AssetAuditResult {
  const findings: AssetFinding[] = [];
  let score = 100;

  // 1. Verificação de Densidade
  if (assets.length > strategy.density.maxAssetsPerPage) {
    findings.push({
      code: "EXCESSIVE_ASSETS",
      reason: `Projeto possui ${assets.length} assets, excedendo o budget de ${strategy.density.maxAssetsPerPage}.`,
      severity: "medium"
    });
    score -= 20;
  }

  // 2. Verificação de Coerência de Tratamento (Simulado)
  const hasInconsistentContrast = false; // Placeholder para análise real futura
  if (hasInconsistentContrast) {
    findings.push({
      code: "INCONSISTENT_VISUAL_TREATMENT",
      reason: "Assets possuem tratamentos de contraste divergentes na mesma página.",
      severity: "medium"
    });
    score -= 15;
  }

  // 3. Relevância Semântica (Simulado por metadados)
  assets.forEach((asset, i) => {
    const config = asset.props?.assetConfig as AssetConfig;
    if (config && config.relevanceScore < 60) {
      findings.push({
        code: "LOW_ASSET_RELEVANCE",
        reason: `Asset na seção ${i} possui baixa relevância semântica para o nicho ${niche}.`,
        severity: "high"
      });
      score -= 30;
    }
  });

  return {
    status: score < 50 ? "BLOCK_DELIVERY" : "APPROVED",
    score: Math.max(0, score),
    findings
  };
}
