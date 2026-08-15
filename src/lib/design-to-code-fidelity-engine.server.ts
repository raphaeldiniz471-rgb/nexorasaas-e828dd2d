/**
 * NEXORA V37 — DESIGN-TO-CODE FIDELITY ENGINE.
 * Orquestrador Central da Camada de Fidelidade.
 */
import { type MasterDocument } from "./master-document.server";
import { type CreativeOrchestrator } from "./creative-orchestrator.server";
import { captureDesignIntent, type DesignIntentState } from "./design-intent-model.server";
import { auditDesignTokens, enforceTokenIntegrity, type FidelityFinding } from "./design-token-fidelity.server";
import { calculateFidelityScore, type FidelityScoreReport } from "./fidelity-score-calculator.server";
import { auditComponentFidelity, auditDomFidelity, auditResponsiveFidelity, auditAccessibilityFidelity } from "./design-fidelity-auditor.server";


export interface FidelityEngineState {
  intent: DesignIntentState;
  findings: FidelityFinding[];
  score: FidelityScoreReport;
  status: "FIDELITY_PENDING" | "FIDELITY_RUNNING" | "FIDELITY_APPROVED" | "FIDELITY_BLOCKED";
}

export class DesignToCodeFidelityEngine {
  private state: FidelityEngineState | null = null;

  async process(projectId: string, md: MasterDocument, currentSpec: any, orchestrator: CreativeOrchestrator): Promise<FidelityEngineState> {
    let brief = (orchestrator as any).state?.brief;
    
    if (!brief) {
      console.warn("V37: Creative Brief missing, initializing fallback brief.");
      const { compileCreativeBrief } = await import("./creative-brief-compiler.server");
      brief = await compileCreativeBrief(md);
    }

    // 1. Captura Intenção
    const intent = captureDesignIntent(md, brief);
    
    // 2. Auditorias Iniciais
    const tokenFindings = auditDesignTokens(currentSpec, intent);
    const componentFindings = auditComponentFidelity(currentSpec, intent);
    const domFindings = auditDomFidelity(currentSpec);
    const responsiveFindings = auditResponsiveFidelity(currentSpec, intent);
    const accFindings = auditAccessibilityFidelity(currentSpec);
    
    const allFindings = [
      ...tokenFindings,
      ...componentFindings,
      ...domFindings,
      ...responsiveFindings,
      ...accFindings
    ];

    // 3. Score
    const score = calculateFidelityScore(allFindings);

    // 4. Status
    const isBlocked = allFindings.some(f => f.severity === "CRITICAL");
    const status = isBlocked ? "FIDELITY_BLOCKED" : "FIDELITY_APPROVED";

    this.state = {
      intent,
      findings: allFindings,
      score,
      status
    };

    orchestrator.recordDecision("V37_FIDELITY_ENGINE", "P1", "Design Fidelity Audit", { 
      status, 
      score: score.total,
      findingsCount: allFindings.length 
    });

    return this.state;
  }

  adaptSpec(currentSpec: any, fidelity: FidelityEngineState): any {
    let spec = { ...currentSpec };
    spec.fidelity = fidelity;
    
    // V37_FINAL: TOKEN_DRIFT Remediation
    // Força a integridade de tokens em tempo de execução.
    spec = enforceTokenIntegrity(spec, fidelity.intent);
    
    // Reforça tokens no spec se houver divergência não-crítica detectada em auditoria
    if (fidelity.status === "FIDELITY_APPROVED" && fidelity.findings.length > 0) {
      fidelity.findings.forEach(f => {
        if (f.code === "COLOR_TOKEN_INTEGRITY_VIOLATION" && f.expected) {
          if (!spec.designSystem) spec.designSystem = { tokens: { colors: {} } };
          const colorKey = f.reason.match(/'(.*?)'/)?.[1];
          if (colorKey) spec.designSystem.tokens.colors[colorKey] = f.expected;
        }
      });
    }

    return spec;
  }
}

