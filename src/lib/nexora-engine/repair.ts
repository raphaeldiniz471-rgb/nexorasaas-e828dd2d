/**
 * ETAPA 12 — AUTO-CORREÇÃO REAL.
 * Ciclo: gerar → renderizar → auditar → corrigir → renderizar novamente.
 * Cada correção é registrada com código, motivo e ação.
 */
import type { Briefing, CompositionTree, CopyBrief, DesignSystem, QAReport } from "./types";
import { renderSite } from "./builder";
import { auditRendered } from "./visual-qa";
import { applyCompleteness, auditCompleteness } from "./completeness";

export type RepairLog = { code: string; reason: string; action: string };

export function buildWithRepair(args: {
  tree: CompositionTree;
  design: DesignSystem;
  briefing: Briefing;
  copy: CopyBrief;
  maxAttempts?: number;
}): { html: string; qa: QAReport; tree: CompositionTree; repairs: RepairLog[] } {
  const maxAttempts = args.maxAttempts ?? 3;
  let tree = applyCompleteness(args.tree, auditCompleteness(args.tree));
  let design = args.design;
  const repairs: RepairLog[] = [];
  let html = renderSite({ tree, design, briefing: args.briefing, copy: args.copy });
  let qa = auditRendered(html, tree, design);

  for (let attempt = 1; attempt < maxAttempts && !qa.ok; attempt++) {
    const criticals = qa.issues.filter((i) => i.severity === "critical");
    for (const issue of criticals) {
      switch (issue.code) {
        case "EMPTY_SECTION": {
          const target = issue.sectionId;
          tree = {
            ...tree,
            pages: tree.pages.map((p) => ({ ...p, sections: p.sections.filter((s) => s.type !== target) })),
          };
          repairs.push({ code: issue.code, reason: issue.message, action: `seção "${target}" removida para eliminar espaço sem função` });
          break;
        }
        case "THIN_PAGE": {
          repairs.push({ code: issue.code, reason: issue.message, action: "densidade das seções elevada para sustentar a jornada" });
          tree = { ...tree, pages: tree.pages.map((p) => ({ ...p, sections: p.sections.map((s) => ({ ...s, density: "high" as const })) })) };
          break;
        }
        case "CONTRAST": {
          design = { ...design, color: { ...design.color, text: design.mode === "dark" ? "#F5F5F7" : "#12131A" } };
          repairs.push({ code: issue.code, reason: issue.message, action: "cor do texto corrigida para garantir leitura" });
          break;
        }
        case "SECTION_MISSING":
        case "NO_MOBILE_RULES":
        case "NO_VIEWPORT":
        case "NO_H1":
        case "NO_CTA":
        case "OVERFLOW_RISK":
        default:
          repairs.push({ code: issue.code, reason: issue.message, action: "página re-renderizada pelo motor determinístico" });
          break;
      }
    }
    tree = applyCompleteness(tree, auditCompleteness(tree));
    html = renderSite({ tree, design, briefing: args.briefing, copy: args.copy });
    qa = auditRendered(html, tree, design);
  }

  return { html, qa, tree, repairs };
}
