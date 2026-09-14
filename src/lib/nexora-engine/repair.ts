/**
 * ETAPA 12 — AUTO-CORREÇÃO REAL EM CAMADAS.
 * contrato de seção → completude → render → QA visual → integridade de fatos
 * → vazamento de briefing → re-render.
 */
import type { Briefing, CompositionTree, CopyBrief, DesignSystem, QAReport, WebsiteContentContract } from "./types";
import { renderSite } from "./builder";
import { auditRendered } from "./visual-qa";
import { applyCompleteness, auditCompleteness } from "./completeness";
import { applySectionContracts, buildSectionContracts } from "./section-contract";
import { applyCrossSections, auditCrossSections } from "./cross-section";
import { auditFactIntegrity } from "./integrity";
import { auditHtmlLeaks } from "./sanitizer";
import type { CtaPlan } from "./cta";
import type { ArtDirection } from "./art-direction";
import type { MobilePlan } from "./mobile-composition";

export type RepairLog = { code: string; reason: string; action: string };

export function buildWithRepair(args: {
  tree: CompositionTree;
  design: DesignSystem;
  briefing: Briefing;
  copy: CopyBrief;
  contract: WebsiteContentContract;
  cta: CtaPlan;
  maxAttempts?: number;
  /** Seções pedidas pelo usuário — imunes a remoção por regra genérica. */
  protectedSections?: string[];
  /** Direção de arte + composição mobile: entram no render de todas as rodadas. */
  art?: ArtDirection;
  mobile?: MobilePlan;
}): { html: string; qa: QAReport; tree: CompositionTree; repairs: RepairLog[]; integrity: ReturnType<typeof auditFactIntegrity> } {
  const maxAttempts = args.maxAttempts ?? 3;
  const repairs: RepairLog[] = [];
  const guarded = new Set(args.protectedSections ?? []);

  // Camada 1 — contrato de conteúdo por seção (remove seção sem dado real)
  const contracts = buildSectionContracts(args.tree, args.briefing, args.contract);
  const scoped = applySectionContracts(args.tree, contracts, args.protectedSections);
  scoped.removed.forEach((id) =>
    repairs.push({ code: "SECTION_WITHOUT_DATA", reason: `seção "${id}" não tinha conteúdo real`, action: "seção removida antes da renderização" }),
  );

  // Camada 2 — redundância entre seções
  const cross = auditCrossSections(scoped.tree);
  let tree = applyCrossSections(scoped.tree, cross);
  cross.forEach((c) => repairs.push({ code: c.code, reason: c.message, action: `redundância tratada em ${c.sections.join(" / ")}` }));

  let design = args.design;
  tree = applyCompleteness(tree, auditCompleteness(tree, args.protectedSections));

  const render = () =>
    renderSite({
      tree,
      design,
      briefing: args.briefing,
      copy: args.copy,
      contract: args.contract,
      cta: args.cta,
      art: args.art,
      mobile: args.mobile,
    });
  let html = render();
  let qa = auditRendered(html, tree, design);


  for (let attempt = 1; attempt < maxAttempts && !qa.ok; attempt++) {
    for (const issue of qa.issues.filter((i) => i.severity === "critical")) {
      switch (issue.code) {
        case "EMPTY_SECTION": {
          const target = issue.sectionId;
          if (target && guarded.has(target)) {
            repairs.push({ code: issue.code, reason: issue.message, action: `seção "${target}" mantida: pedido explícito do usuário` });
            break;
          }
          tree = { ...tree, pages: tree.pages.map((p) => ({ ...p, sections: p.sections.filter((s) => s.type !== target) })) };
          repairs.push({ code: issue.code, reason: issue.message, action: `seção "${target}" removida para eliminar espaço sem função` });
          break;
        }

        case "THIN_PAGE":
          tree = { ...tree, pages: tree.pages.map((p) => ({ ...p, sections: p.sections.map((s) => ({ ...s, density: "high" as const })) })) };
          repairs.push({ code: issue.code, reason: issue.message, action: "densidade das seções elevada para sustentar a jornada" });
          break;
        case "CONTRAST":
          design = { ...design, color: { ...design.color, text: design.mode === "dark" ? "#F5F5F7" : "#12131A" } };
          repairs.push({ code: issue.code, reason: issue.message, action: "cor do texto corrigida para garantir leitura" });
          break;
        default:
          repairs.push({ code: issue.code, reason: issue.message, action: "página re-renderizada pelo motor determinístico" });
          break;
      }
    }
    tree = applyCompleteness(tree, auditCompleteness(tree, args.protectedSections));
    html = render();
    qa = auditRendered(html, tree, design);
  }

  // Camada 3 — vazamento de briefing / placeholder no HTML final
  const leaks = auditHtmlLeaks(html);
  leaks.forEach((l) => repairs.push({ code: l.code, reason: l.reason, action: "trecho sinalizado para o gate de conteúdo" }));

  // Camada 4 — integridade dos fatos informados pelo usuário
  const integrity = auditFactIntegrity(html, args.briefing, "render");
  integrity.forEach((m) =>
    repairs.push({ code: "FACT_MISSING", reason: `"${m.expected}" (${m.fact}) não apareceu na página`, action: "fato sinalizado no relatório de integridade" }),
  );

  return { html, qa, tree, repairs, integrity };
}
