import { captureDesignIntent } from "./design-intent-model.server";
import { auditDesignTokens } from "./design-token-fidelity.server";
import { calculateFidelityScore } from "./fidelity-score-calculator.server";
import { auditComponentFidelity, auditDomFidelity, auditResponsiveFidelity, auditAccessibilityFidelity } from "./design-fidelity-auditor.server";
export class DesignToCodeFidelityEngine {
    state = null;
    async process(projectId, md, currentSpec, orchestrator) {
        let brief = orchestrator.state?.brief;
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
    adaptSpec(currentSpec, fidelity) {
        const spec = { ...currentSpec };
        spec.fidelity = fidelity;
        // Reforça tokens no spec se houver divergência não-crítica
        if (fidelity.status === "FIDELITY_APPROVED" && fidelity.findings.length > 0) {
            fidelity.findings.forEach(f => {
                if (f.code === "COLOR_TOKEN_MISMATCH" && f.expected) {
                    // Correção automática de tokens (Autonomous Fidelity Fix)
                    if (!spec.designSystem)
                        spec.designSystem = { tokens: { colors: {} } };
                    const colorKey = f.reason.match(/'(.*?)'/)?.[1];
                    if (colorKey)
                        spec.designSystem.tokens.colors[colorKey] = f.expected;
                }
            });
        }
        return spec;
    }
}
