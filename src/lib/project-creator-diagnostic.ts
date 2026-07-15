/**
 * Nexora — AUDITOR DE DIAGNÓSTICO do Criador de Projetos.
 *
 * NÃO corrige nada. Apenas investiga o fluxo:
 *   Usuário → Classificador → Diretiva → Blueprint → Gerador → Auditor
 * e aponta em qual etapa a arquitetura SaaS é perdida (por que o sistema
 * entrega apenas landing page quando o usuário pede um SaaS).
 *
 * Complementa (mas não substitui):
 *  - src/lib/project-auditor.ts        → qualidade do artefato
 *  - src/lib/project-rules-auditor.ts  → aderência às regras 0–18
 */
import { classifyProjectKind } from "./project-creator-directive";
import {
  inferPipelineCategory,
  normalizePipelineCategory,
  isSystemCategory,
  isWebCategory,
  type PipelineCategory,
} from "./pipeline-router";
import { detectNiche } from "./saas-niche-blueprints";

export type DiagnosticRootCause =
  | "CLASSIFIER_NOT_INVOKED"
  | "CLASSIFICATION_FAILURE"
  | "DIRECTIVE_NOT_LOADED"
  | "BLUEPRINT_INCOMPLETE"
  | "SAAS_TEMPLATE_MISSING"
  | "LANDING_TEMPLATE_PRIORITY"
  | "AUDITOR_NOT_BLOCKING"
  | "OTHER"
  | "NONE";

export type DiagnosticStep = {
  step: string;                                // ex.: "ETAPA 1 — Fluxo de decisão"
  expected: string;
  actual: string;
  status: "ok" | "warn" | "fail";
  error?: string;                              // código curto (CLASSIFICATION_FAILURE, ...)
};

export type DiagnosticInput = {
  prompt: string;
  /** Categoria efetivamente escolhida pelo pipeline (se disponível). */
  categoryChosen?: string | null;
  /** Blueprint/spec gerado (páginas + módulos) — se disponível. */
  blueprint?: {
    tipo?: string;
    paginas?: string[];
    modulos?: string[];
  } | null;
  /** Se o auditor foi executado e bloqueou. */
  auditorRan?: boolean;
  auditorBlocked?: boolean;
};

export type DiagnosticReport = {
  prompt: string;
  wantsSaas: boolean;
  classifierKind: "saas" | "business";
  inferredCategory: PipelineCategory | null;
  chosenCategory: PipelineCategory | null;
  niche: string | null;
  steps: DiagnosticStep[];
  rootCause: DiagnosticRootCause;
  currentPath: string;                         // "Usuário → ? → Landing Page"
  correctPath: string;                         // "Usuário → Classificador SaaS → ..."
  recommendation: string;
};

const REQUIRED_SAAS_PAGES = ["landing", "login", "cadastro", "dashboard"];

/** Executa o diagnóstico completo, sem alterar nada no pipeline. */
export function diagnoseCreator(input: DiagnosticInput): DiagnosticReport {
  const prompt = (input.prompt || "").trim();
  const promptLc = prompt.toLowerCase();
  const wantsSaas = /(saas|plataforma|sistema|software|aplicativo|ferramenta|gest(ã|a)o|dashboard para)/.test(promptLc);

  const classifierKind = classifyProjectKind(prompt);
  const inferredCategory = inferPipelineCategory(prompt);
  const chosenCategory =
    normalizePipelineCategory(input.categoryChosen ?? null) ?? inferredCategory;
  const niche = detectNiche(prompt)?.slug ?? null;

  const steps: DiagnosticStep[] = [];
  let rootCause: DiagnosticRootCause = "NONE";

  // ETAPA 1 — Fluxo de decisão
  steps.push({
    step: "ETAPA 1 — Fluxo de decisão",
    expected: wantsSaas ? "tipo = SaaS" : "tipo coerente com o pedido",
    actual: `classifier=${classifierKind} · inferred=${inferredCategory ?? "null"}`,
    status: wantsSaas && classifierKind !== "saas" ? "fail" : "ok",
    error: wantsSaas && classifierKind !== "saas" ? "CLASSIFICATION_FAILURE" : undefined,
  });

  // ETAPA 2 — Classificador
  // classifyProjectKind existe em project-creator-directive.ts mas NÃO é
  // chamado pelo pipeline-router (que usa inferPipelineCategory próprio).
  const classifierInvoked = false; // grep confirma: sem call-sites fora do próprio arquivo
  steps.push({
    step: "ETAPA 2 — Classificador de projeto",
    expected: "classifyProjectKind() invocado ANTES da geração",
    actual: classifierInvoked
      ? "invocado"
      : "definido em project-creator-directive.ts mas nunca chamado pelo pipeline-router",
    status: classifierInvoked ? "ok" : "fail",
    error: classifierInvoked ? undefined : "CLASSIFIER_NOT_INVOKED",
  });
  if (rootCause === "NONE" && !classifierInvoked && wantsSaas) rootCause = "CLASSIFIER_NOT_INVOKED";

  // ETAPA 3 — Diretiva carregada?
  const directiveLoaded = typeof classifyProjectKind === "function"; // import resolve → carregado
  steps.push({
    step: "ETAPA 3 — Diretivas do Criador",
    expected: "project-creator-directive.ts carregado com regras SaaS (R17)",
    actual: directiveLoaded ? "carregado" : "não carregado",
    status: directiveLoaded ? "ok" : "fail",
    error: directiveLoaded ? undefined : "DIRECTIVE_NOT_LOADED",
  });
  if (rootCause === "NONE" && !directiveLoaded) rootCause = "DIRECTIVE_NOT_LOADED";

  // ETAPA 4 — Gerador / template escolhido
  const routedToWeb = isWebCategory(chosenCategory);
  const routedToSystem = isSystemCategory(chosenCategory);
  steps.push({
    step: "ETAPA 4 — Gerador chamado",
    expected: wantsSaas ? "runSystem (system-first, SaaS)" : "coerente com o pedido",
    actual: routedToSystem ? "runSystem" : routedToWeb ? "runWeb (landing/site)" : "indefinido",
    status: wantsSaas && !routedToSystem ? "fail" : "ok",
    error: wantsSaas && routedToWeb ? "LANDING_TEMPLATE_PRIORITY" : undefined,
  });
  if (rootCause === "NONE" && wantsSaas && routedToWeb) rootCause = "LANDING_TEMPLATE_PRIORITY";

  // ETAPA 5 — Prioridade das regras
  // pipeline-router: keyword de landing tem PRIORIDADE MÁXIMA (linha 35).
  // Se o prompt contém "página", "landing", "vsl", vira "web" mesmo com "saas" junto.
  const landingWord = /\b(p[áa]gina\s+de\s+vendas?|landing|vsl|one\s*page|hotsite|institucional|portf[óo]lio)\b/i.test(prompt);
  const conflict = wantsSaas && landingWord;
  steps.push({
    step: "ETAPA 5 — Prioridade das regras",
    expected: "arquitetura (SaaS) tem prioridade sobre layout (landing)",
    actual: conflict
      ? "conflito: prompt cita SaaS + landing/página → router prioriza landing (pipeline-router linha 35)"
      : "sem conflito de prioridade",
    status: conflict ? "fail" : "ok",
    error: conflict ? "LANDING_TEMPLATE_PRIORITY" : undefined,
  });
  if (rootCause === "NONE" && conflict) rootCause = "LANDING_TEMPLATE_PRIORITY";

  // ETAPA 6 — Blueprint
  const bp = input.blueprint ?? null;
  if (wantsSaas && bp) {
    const pages = (bp.paginas ?? []).map((p) => p.toLowerCase());
    const missing = REQUIRED_SAAS_PAGES.filter((r) => !pages.some((p) => p.includes(r)));
    const modsMissing = !bp.modulos?.length;
    const bad = bp.tipo && bp.tipo.toLowerCase() !== "saas";
    const fail = missing.length > 0 || modsMissing || bad;
    steps.push({
      step: "ETAPA 6 — Blueprint",
      expected: 'tipo="SaaS" + paginas:[landing,login,cadastro,dashboard] + modulos do nicho',
      actual: `tipo=${bp.tipo ?? "?"} · paginas=[${pages.join(",") || "—"}] · modulos=${bp.modulos?.length ?? 0}`,
      status: fail ? "fail" : "ok",
      error: fail ? "BLUEPRINT_INCOMPLETE" : undefined,
    });
    if (rootCause === "NONE" && fail) rootCause = "BLUEPRINT_INCOMPLETE";
  } else if (wantsSaas) {
    steps.push({
      step: "ETAPA 6 — Blueprint",
      expected: "blueprint SaaS antes da geração",
      actual: "blueprint não fornecido para diagnóstico",
      status: "warn",
    });
  }

  // ETAPA 7 — Auditor bloqueou?
  if (wantsSaas) {
    const ok = input.auditorRan && input.auditorBlocked;
    steps.push({
      step: "ETAPA 7 — Auditor",
      expected: "SAAS_INCOMPLETE bloqueia entrega e dispara correção",
      actual: input.auditorRan
        ? input.auditorBlocked ? "bloqueou" : "rodou mas apenas avisou"
        : "não foi executado",
      status: ok ? "ok" : "fail",
      error: ok ? undefined : "AUDITOR_NOT_BLOCKING",
    });
    if (rootCause === "NONE" && !ok) rootCause = "AUDITOR_NOT_BLOCKING";
  }

  const currentPath = buildPath(
    "Usuário",
    classifierInvoked ? "Classificador" : "(classificador ignorado)",
    routedToSystem ? "Gerador SaaS" : routedToWeb ? "Gerador Landing" : "?",
    routedToWeb ? "Landing Page" : routedToSystem ? "SaaS" : "?",
  );
  const correctPath = buildPath(
    "Usuário",
    "Classificador SaaS",
    "Blueprint SaaS (landing+auth+dashboard+módulos)",
    "Gerador SaaS",
    "Auditoria (bloqueia se incompleto)",
    "Entrega",
  );

  return {
    prompt,
    wantsSaas,
    classifierKind,
    inferredCategory,
    chosenCategory,
    niche,
    steps,
    rootCause,
    currentPath,
    correctPath,
    recommendation: recommend(rootCause),
  };
}

function buildPath(...nodes: string[]): string {
  return nodes.join("\n↓\n");
}

function recommend(cause: DiagnosticRootCause): string {
  switch (cause) {
    case "CLASSIFIER_NOT_INVOKED":
      return "Wire classifyProjectKind() no pipeline-router antes de inferPipelineCategory — quando kind='saas', forçar system-first e ignorar keyword de landing.";
    case "CLASSIFICATION_FAILURE":
      return "Ampliar SAAS_KEYWORDS e revisar a heurística de classifyProjectKind (o pedido é SaaS mas foi classificado como business).";
    case "LANDING_TEMPLATE_PRIORITY":
      return "Inverter prioridade em pipeline-router.inferPipelineCategory: SaaS deve ganhar quando 'saas/plataforma/sistema' aparecer, mesmo com a palavra 'página/landing' presente.";
    case "BLUEPRINT_INCOMPLETE":
      return "Blueprint gerado sem landing+login+cadastro+dashboard+módulos do nicho. Aplicar saas-niche-blueprints.ts como base obrigatória.";
    case "SAAS_TEMPLATE_MISSING":
      return "Nenhum template SaaS foi chamado. Garantir runSystem quando category ∈ SYSTEM_CATEGORIES.";
    case "AUDITOR_NOT_BLOCKING":
      return "Auditor detecta SAAS_INCOMPLETE mas não bloqueia — plugar auditProject() como gate obrigatório antes da entrega.";
    case "DIRECTIVE_NOT_LOADED":
      return "project-creator-directive.ts não está sendo importado pelo gerador; garantir carregamento antes da geração.";
    case "NONE":
      return "Nenhuma causa raiz detectada com os dados fornecidos.";
    default:
      return "Causa raiz não identificada — fornecer categoryChosen + blueprint para diagnóstico completo.";
  }
}

/** Relatório textual para logs / UI. */
export function renderDiagnosticReport(r: DiagnosticReport): string {
  const icon = (s: DiagnosticStep["status"]) => (s === "ok" ? "✅" : s === "warn" ? "⚠️" : "❌");
  const lines = [
    "═══ DIAGNÓSTICO DO CRIADOR NEXORA ═══",
    `Prompt: ${r.prompt}`,
    `Quer SaaS? ${r.wantsSaas ? "sim" : "não"} · Classifier=${r.classifierKind} · Inferred=${r.inferredCategory ?? "null"} · Chosen=${r.chosenCategory ?? "null"} · Nicho=${r.niche ?? "—"}`,
    "",
    ...r.steps.map((s) => `${icon(s.status)} ${s.step}\n   esperado: ${s.expected}\n   atual:    ${s.actual}${s.error ? `\n   erro:     ${s.error}` : ""}`),
    "",
    `Causa raiz: ${r.rootCause}`,
    "",
    "Caminho atual:",
    r.currentPath,
    "",
    "Caminho correto:",
    r.correctPath,
    "",
    `Correção recomendada: ${r.recommendation}`,
  ];
  return lines.join("\n");
}

export const DIAGNOSTIC_DIRECTIVE = `═══ AUDITOR DE DIAGNÓSTICO (investigação, não correção) ═══
Antes de alterar regras do Criador, rodar diagnoseCreator() em
src/lib/project-creator-diagnostic.ts para localizar a etapa que quebra
a arquitetura SaaS (classificador ausente, prioridade errada em
pipeline-router, blueprint incompleto ou auditor sem bloqueio).
Este auditor NUNCA corrige — apenas aponta a causa raiz.`;
