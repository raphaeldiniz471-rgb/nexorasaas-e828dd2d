/**
 * NEXORA V35 — CREATIVE OPERATING SYSTEM.
 * 
 * O CÉREBRO ORQUESTRADOR que coordena todos os motores de Design Intelligence.
 */
import { MasterDocument } from "./master-document.server";
import { compileCreativeBrief, type CreativeBrief } from "./creative-brief-compiler.server";
import { consolidateCreativeQualityScore, type CreativeQualityScore } from "./creative-quality-consolidator.server";
import { checkCreativeRegression, recordCreativeVersion } from "./creative-regression-system.server";
import { getCreativeDesignTokens } from "./creative-governance.server";
import { evaluateMaturity, type MaturityLevel } from "./creative-maturity-model.server";

export type DecisionPriority = "P0" | "P1" | "P2" | "P3" | "P4" | "P5" | "P6";

export interface CreativeDesignState {
  projectId: string;
  brief: CreativeBrief;
  tokens: ReturnType<typeof getCreativeDesignTokens>;
  maturity: MaturityLevel;
  scores: CreativeQualityScore;
  history: any[];
  decisions: Array<{
    engine: string;
    priority: DecisionPriority;
    intent: string;
    decision: any;
  }>;
}

/**
 * NEXORA V35 ORCHESTRATOR
 */
export class CreativeOrchestrator {
  private state: CreativeDesignState | null = null;

  async initialize(projectId: string, md: MasterDocument): Promise<CreativeDesignState> {
    const brief = await compileCreativeBrief(md);
    const tokens = getCreativeDesignTokens(brief);
    const maturity = evaluateMaturity(md);
    
    this.state = {
      projectId,
      brief,
      tokens,
      maturity,
      scores: { total: 0, engines: {} },
      history: [],
      decisions: []
    };

    return this.state;
  }

  /**
   * Resolve conflitos entre motores baseado na hierarquia P0-P6.
   */
  resolveConflict(e1: { engine: string; priority: DecisionPriority; decision: any }, 
                  e2: { engine: string; priority: DecisionPriority; decision: any }): any {
    const pMap: Record<DecisionPriority, number> = { P0: 0, P1: 1, P2: 2, P3: 3, P4: 4, P5: 5, P6: 6 };
    
    if (pMap[e1.priority] < pMap[e2.priority]) {
      this.recordDecision(e1.engine, e1.priority, "Conflict Resolution Win", e1.decision);
      return e1.decision;
    }
    
    this.recordDecision(e2.engine, e2.priority, "Conflict Resolution Win", e2.decision);
    return e2.decision;
  }

  recordDecision(engine: string, priority: DecisionPriority, intent: string, decision: any) {
    if (!this.state) return;
    this.state.decisions.push({ engine, priority, intent, decision });
    
    // Auditoria de Propagação (V37)
    console.log(`[V35_DECISION] ${engine} (${priority}): ${intent}`, decision);
  }

  async finalizeGeneration(currentSpec: any): Promise<{ ok: boolean; score: number; rollback?: boolean }> {
    if (!this.state) return { ok: false, score: 0 };
    
    const newScores = await consolidateCreativeQualityScore(currentSpec, this.state);
    const regression = await checkCreativeRegression(this.state.projectId, newScores);
    
    if (regression.isRegression) {
      return { ok: false, score: newScores.total, rollback: true };
    }

    await recordCreativeVersion(this.state.projectId, this.state, newScores);
    return { ok: true, score: newScores.total };
  }
}
