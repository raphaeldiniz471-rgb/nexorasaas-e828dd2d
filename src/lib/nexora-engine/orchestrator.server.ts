/**
 * NEXORA GENERATIVE ENGINE V1 — ORQUESTRADOR.
 *
 * UNDERSTAND → STRATEGIZE → COPY → ARCHITECT → ART DIRECT → COMPOSE →
 * BUILD → RENDER → AUDIT → REPAIR → DELIVER
 *
 * Cada etapa é independente, testável e substituível. Nenhuma etapa
 * reinterpreta o prompt bruto de outra. Zero Math.random() no caminho criativo.
 */
import { pickBankImages } from "../media-bank.server";
import { buildBriefing } from "./briefing";
import { buildStrategy } from "./strategy";
import { auditCopyBrief, buildCopyBrief, copyBriefIssues } from "./copy-brief";
import { buildArchitecture } from "./architecture";
import { generateDesignSystem } from "./design-system";
import {
  dedupeSemantics,
  fingerprintHash,
  fingerprintTokens,
  maxSimilarity,
  recomposeSeed,
  SIMILARITY_LIMIT,
  type PriorSignature,
} from "./diversity";
import { planAssets } from "./assets";
import { composeSite } from "./composition";
import { buildSectionItems } from "./section-items";
import { buildContentContract } from "./content-contract";
import { buildCtaPlan } from "./cta";
import { runContentGates } from "./content-qa";
import { buildWithRepair } from "./repair";

import { scoreRun } from "./score";
import { buildEngineDirective } from "./directive";
import { fnv1a } from "./seed";
import { setUserSourceOfTruth } from "./user-content";
import {
  auditGeneratedSiteAgainstSourceOfTruth,
  buildRequirementGraph,
  setRequirementGraph,
} from "./requirement-graph";
import { enforceContentPreservation } from "./content-preservation";
import { loadPriorSignatures, persistEngineRun } from "./memory.server";
import { detectInventedFacts, stripInventedFacts } from "./invented-facts";
import { detectConflicts } from "./conflicts";
import {
  evidenceLogLine,
  traceRequirementEvidence,
  type RequirementEvidenceReport,
} from "./requirement-evidence";
import { runDeliveryGate } from "./delivery-gate";
import { interactionScript } from "./interactions";
import {
  beginEngineDiagnostics,
  engineErrors,
  engineErrorSummary,
  recordEngineError,
} from "./errors";

import {
  buildSpecification,
  enforceSpecification,
  logFidelity,
  requiredSectionPlan,
  specDirective,
  specificationPasses,
  traceSpecification,
} from "./specification";

import { applyArtDirection, extractArtDirection } from "./art-direction";
import { buildMobilePlan } from "./mobile-composition";
import { buildCanonicalBrief, canonicalBriefDirective, logCanonicalBrief } from "./canonical-brief";
import { enforceIntentFidelity } from "./intent-fidelity";

import type { EngineRun } from "./types";

export type EngineInput = {
  projectId: string;
  prompt: string;
  /** Contexto da conversa — entra na fonte de verdade junto do pedido. */
  sessionContext?: string;
  projectName?: string;
  userImages?: string[];
  searchImages?: string[];
  priors?: PriorSignature[];
  persist?: boolean;
};

export async function runGenerativeEngine(input: EngineInput): Promise<EngineRun> {
  // Diagnóstico limpo por geração: nenhum erro de execução anterior vaza para cá.
  beginEngineDiagnostics();
  const stages: EngineRun["stages"] = [];

  const t = <T>(stage: string, fn: () => T): T => {
    const t0 = Date.now();
    try {
      const out = fn();
      stages.push({ stage, ms: Date.now() - t0, ok: true });
      return out;
    } catch (e) {
      stages.push({ stage, ms: Date.now() - t0, ok: false });
      throw e;
    }
  };

  // 0. SOURCE OF TRUTH — o texto original fica disponível o pipeline inteiro.
  setUserSourceOfTruth(input.prompt, input.sessionContext);
  // 0.1 REQUIREMENT GRAPH — autoridade central de fidelidade ao pedido.
  const graph = setRequirementGraph(buildRequirementGraph(input.prompt, input.sessionContext));

  // 0.2 ART DIRECTION — adjetivos do cliente viram decisões visuais reais.
  const art = t("art-direction", () => extractArtDirection(input.prompt, input.sessionContext));

  // 1. UNDERSTAND
  const briefing = t("briefing", () =>
    buildBriefing(input.prompt, { projectName: input.projectName }),
  );
  // 2. STRATEGIZE
  const strategy = t("strategy", () => buildStrategy(briefing));

  const priors = input.priors ?? (await loadPriorSignatures(briefing.niche));
  const baseSeed = `${input.projectId}|${fnv1a(input.prompt).toString(36)}`;

  let seed = baseSeed;
  let attempts = 0;
  let copy = t("copy", () => auditCopyBrief(buildCopyBrief(briefing, strategy, seed)));
  let architecture = t(
    "architecture",
    () => dedupeSemantics(buildArchitecture(briefing, strategy, copy, seed)).plan,
  );
  let design = t("design", () =>
    applyArtDirection(generateDesignSystem(briefing, strategy, seed), art),
  );
  let tokens = fingerprintTokens(architecture, design);
  let similarity = maxSimilarity(tokens, priors);

  // 7. CREATIVE DIVERSITY — recomposição controlada e coerente
  while (similarity > SIMILARITY_LIMIT && attempts < 3) {
    attempts++;
    seed = recomposeSeed(baseSeed, attempts);
    copy = auditCopyBrief(buildCopyBrief(briefing, strategy, seed));
    architecture = dedupeSemantics(buildArchitecture(briefing, strategy, copy, seed)).plan;
    design = applyArtDirection(generateDesignSystem(briefing, strategy, seed), art);
    tokens = fingerprintTokens(architecture, design);
    similarity = maxSimilarity(tokens, priors);
  }
  stages.push({ stage: "diversity", ms: 0, ok: true });

  // 8. ASSETS + COMPOSITION
  // FUNDOS SEMPRE REAIS: se o pedido não trouxe fotos e a busca externa voltou
  // vazia, o banco de mídia por nicho abastece o pool. Sem pool, o motor
  // registra a falha — nunca entrega seções de imagem vazias em silêncio.
  const userImages = input.userImages ?? [];
  let searchImages = input.searchImages ?? [];
  if (userImages.length === 0 && searchImages.length === 0) {
    const bank = await pickBankImages({
      niche: briefing.subniche ?? briefing.niche,
      prompt: input.prompt,
      seed,
      limit: 16,
    });
    searchImages = bank.images.map((i) => i.url).filter(Boolean);
    if (searchImages.length === 0)
      recordEngineError({
        code: "MEDIA_POOL_EMPTY",
        stage: "COMPOSITION",
        cause: "nenhuma imagem do usuário, da busca ou do banco de mídia disponível",
        severity: "warning",
        recovery: "seções de imagem omitidas; pendência de fotos reportada ao cliente",
        context: { niche: briefing.niche },
      });
  }
  const assets = t("assets", () =>
    planAssets({
      architecture,
      design,
      userImages,
      searchImages,
      seed,
    }),
  );
  const cta = t("cta", () => buildCtaPlan(briefing, strategy));
  const contract = t("contract", () =>
    buildContentContract({ briefing, strategy, copy, architecture, design, assets }),
  );
  // COPY NATIVA DE CONTEÚDO: itens de cada seção escritos a partir do pedido.
  const sectionItems = t("section-items", () => buildSectionItems(briefing, strategy, copy));
  const composition0 = t("composition", () =>
    composeSite({
      briefing,
      strategy,
      copy,
      architecture,
      design,
      assets,
      contract,
      cta,
      seed,
      items: sectionItems,
      art,
    }),
  );

  // 8.1 MOBILE COMPOSITION — o celular tem ordem, escala e CTA próprios.
  const mobile = t("mobile-composition", () =>
    buildMobilePlan({ tree: composition0, desiredAction: briefing.desiredAction, cta }),
  );

  // 9-12. BUILD → RENDER → AUDIT → REPAIR
  // Seções pedidas pelo usuário (literal + semântica) nunca são removidas.
  const specification = t("specification", () => buildSpecification(graph));
  const requestedSections = requiredSectionPlan(specification);

  // 8.2 CANONICAL BRIEF — pedido integral + representação estruturada única.
  const canonicalBrief = t("canonical-brief", () =>
    buildCanonicalBrief({
      prompt: input.prompt,
      sessionContext: input.sessionContext,
      briefing,
      strategy,
      graph,
      specification,
      art,
      mobile,
    }),
  );
  logCanonicalBrief(canonicalBrief, "understood");

  const built = t("build", () =>
    buildWithRepair({
      tree: composition0,
      design,
      briefing,
      copy,
      contract,
      cta,
      protectedSections: requestedSections,
      art,
      mobile,
    }),
  );

  const contentGates = t("content-gates", () =>
    runContentGates({ html: built.html, tree: built.tree, briefing, contract, design }),
  );

  const finalTokens = fingerprintTokens(architecture, design, built.tree);
  const score = t("score", () =>
    scoreRun({
      qa: built.qa,
      tree: built.tree,
      briefing,
      copy,
      similarity,
      copyIssues: copyBriefIssues(copy),
    }),
  );
  // SPECIFICATION LAYER — pedido → requisitos numerados e verificáveis.
  const directive = t(
    "directive",
    () =>
      `${canonicalBriefDirective(canonicalBrief)}\n\n${specDirective(specification)}\n\n${buildEngineDirective({ briefing, strategy, copy, architecture, design, composition: built.tree, assets })}`,
  );

  // CONTENT_PRESERVATION_CHECK — nada do pedido pode ficar de fora.
  const preserved = t("preservation", () => enforceContentPreservation(built.html, input.prompt));

  // VALIDAR → CORRIGIR → VALIDAR NOVAMENTE (autocorreção direcionada).
  let html = preserved.html;
  let specTrace = t("spec-trace", () => traceSpecification(specification, html));
  logFidelity(specification, specTrace, "generated");
  const specRepairs: string[] = [];
  if (!specificationPasses(specTrace)) {
    const fixed = t("spec-repair", () => enforceSpecification(html, specification, "engine"));
    html = fixed.html;
    specRepairs.push(...fixed.injected);
    specTrace = fixed.trace;
    logFidelity(specification, specTrace, "repaired");
  }

  // DESTINO REAL DA AÇÃO: se a seção alvo não foi composta, o CTA passa a
  // apontar para a âncora de conversão que existe de fato no artefato.
  let ctaHref = cta.base;
  if (ctaHref.startsWith("#") && !html.includes(`href="${ctaHref}"`)) {
    const rendered =
      html.match(/<a[^>]*class="btn btn-primary"[^>]*href="(#[^"]+)"/i)?.[1] ??
      html.match(/<a[^>]*href="(#[^"]+)"[^>]*class="btn btn-primary"/i)?.[1] ??
      html.match(/href="(#[^"/][^"]*)"/i)?.[1] ??
      "";
    if (rendered && rendered !== ctaHref) {
      recordEngineError({
        code: "CTA_TARGET_RETARGETED",
        stage: "RENDER",
        cause: `destino ${ctaHref} não foi composto no artefato`,
        severity: "warning",
        recovery: `ação redirecionada para ${rendered} (âncora existente)`,
        context: { from: ctaHref, to: rendered },
      });
      ctaHref = rendered;
    }
  }

  // INTENT FIDELITY — a intenção virou consequência real? Senão, reparo e revalidação.
  const intent = t("intent-fidelity", () =>
    enforceIntentFidelity({
      html,
      art,
      mobile,
      facts: canonicalBrief.explicitValues,
      sections: specification.plan,
      ctaHref,
    }),
  );
  html = intent.html;
  console.log(
    `[nge][intent-fidelity] ok=${intent.report.ok} total=${intent.report.scores.total} visual=${intent.report.scores.visual} responsive=${intent.report.scores.responsive} intent=${intent.report.scores.intent} repairs=${intent.repairs.length} pendentes=${intent.report.issues.map((i) => i.req).join(",") || "nenhum"}`,
  );

  // FATO INVENTADO — o site afirmou algo que o cliente nunca informou?
  let invented = t("invented-facts", () =>
    detectInventedFacts({ html, prompt: input.prompt, briefing, contract }),
  );
  if (!invented.ok) {
    const cleaned = t("invented-facts-repair", () => stripInventedFacts(html, invented));
    html = cleaned.html;
    invented = detectInventedFacts({ html, prompt: input.prompt, briefing, contract });
    for (const issue of invented.issues)
      recordEngineError({
        code: issue.code,
        stage: "QA",
        cause: issue.reason,
        severity: issue.severity,
        recovery: "afirmação sinalizada para remoção/confirmação (nada é publicado como verdade)",
        context: { claim: issue.claim.slice(0, 80), kind: issue.kind },
      });
  }
  console.log(
    `[nge][invented-facts] ok=${invented.ok} checked=${invented.checked} issues=${invented.issues.map((i) => i.code).join(",") || "nenhum"}`,
  );

  // CONFLITOS — exigências incompatíveis são decididas por hierarquia, nunca em silêncio.
  const conflicts = t("conflicts", () =>
    detectConflicts({ prompt: input.prompt, briefing, graph }),
  );
  if (conflicts.conflicts.length)
    console.log(
      `[nge][conflicts] ${conflicts.conflicts.map((c) => `${c.code}->${c.chosen}`).join(" ")}`,
    );

  // EVIDÊNCIA FUNCIONAL — o que o cliente pediu funciona de fato no artefato?
  const plannedSections = (architecture.pages ?? []).flatMap((pg) =>
    (pg.sections ?? []).map((sec) => String((sec as { type?: string }).type ?? "")),
  );
  let evidence: RequirementEvidenceReport = t("evidence", () =>
    traceRequirementEvidence({ html, prompt: input.prompt, plannedSections }),
  );
  if (!evidence.ok || evidence.pendingClientData.length) {
    // Reparo por CLASSE: comportamento ausente é recolocado a partir da
    // estrutura já presente no HTML (nunca um remendo por requisito).
    const needs = {
      lightbox: /data-lightbox=/i.test(html),
      form: /data-nexora-lead-form/i.test(html),
      pages: (html.match(/data-page="/g) ?? []).length >= 2,
    };
    const script = interactionScript(needs);
    if (script && !/id="nx-behavior-script"/i.test(html)) {
      html = html.includes("</body>")
        ? html.replace("</body>", `${script}</body>`)
        : `${html}${script}`;
      evidence = traceRequirementEvidence({ html, prompt: input.prompt, plannedSections });
    }
    for (const item of [
      ...evidence.missingRequired,
      ...evidence.partialRequired,
      ...evidence.pendingClientData,
    ])
      recordEngineError({
        code: item.pendingClientData
          ? `REQUIREMENT_PENDING_CLIENT_DATA_${item.code}`
          : `REQUIREMENT_WITHOUT_EVIDENCE_${item.code}`,
        stage: "QA",
        cause: item.pendingClientData
          ? `falta ${item.pendingClientData}`
          : item.gaps.join("; ") || "sem evidência verificável",
        severity: item.pendingClientData
          ? "warning"
          : item.status === "MISSING"
            ? "critical"
            : "warning",
        recovery: item.pendingClientData
          ? "seção omitida em vez de inventar conteúdo; pendência reportada ao cliente"
          : "requisito reportado ao portão de entrega (nada é entregue como concluído)",
        context: {
          requirement: item.id,
          section: item.section ?? "",
          component: item.component ?? "",
        },
        requirement: item.id,
      });
  }
  console.log(evidenceLogLine(evidence));

  const delivery = t("delivery-gate", () =>
    runDeliveryGate({
      evidence,
      inventedCritical: invented.issues
        .filter((i) => i.severity === "critical")
        .map((i) => i.claim.slice(0, 80)),
      afterRepair: true,
    }),
  );
  console.log(
    `[nge][delivery] decision=${delivery.decision} fidelity=${delivery.fidelityScore} blocking=${delivery.blocking.join(",") || "nenhum"}`,
  );

  // AUDITORIA PÓS-GERAÇÃO — requisitos explícitos do cliente × site entregue.
  const fidelityAudit = t("fidelity-audit", () =>
    auditGeneratedSiteAgainstSourceOfTruth(html, graph),
  );

  const errors = engineErrors();
  const errorSummary = engineErrorSummary();
  if (errorSummary.total)
    console.log(
      `[nge][errors] total=${errorSummary.total} critical=${errorSummary.critical} ${JSON.stringify(errorSummary.byCode)}`,
    );

  const run: EngineRun = {
    version: "NEXORA_GENERATIVE_ENGINE_V1",
    projectId: input.projectId,
    originalUserPrompt: input.prompt,
    preservation: preserved.report,
    briefing,
    strategy,
    copy,
    architecture,
    design,
    assets,
    composition: built.tree,
    html,
    qa: built.qa,
    score,
    fingerprint: {
      hash: fingerprintHash(finalTokens),
      tokens: finalTokens,
      similarity,
      recomposeAttempts: attempts,
    },
    repairs: built.repairs,
    directive,
    contract,
    contentGates,
    integrity: built.integrity,
    stages,
    requirementGraph: graph,
    fidelityAudit,
    specification,
    specTrace,
    specRepairs,
    artDirection: art,
    mobilePlan: mobile,
    canonicalBrief,
    intentFidelity: intent.report,
    intentRepairs: intent.repairs,
    inventedFacts: invented,
    conflicts,
    evidence,
    delivery,
    errors,

    diagnostics: {
      pipelineUsed: "NEXORA_GENERATIVE_ENGINE_V1",
      promptVersion: "RAW_INTEGRAL",
      sourceOfTruthVersion: graph.version,
      requirementsVersion: graph.extracted.version,
      architectureVersion: architecture.version,
      postProcessingVersion: "NGE_PRESERVATION_V1",
    },
  };

  if (input.persist !== false) await persistEngineRun(run);
  return run;
}
