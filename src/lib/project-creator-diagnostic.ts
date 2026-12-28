import { classifyProjectIntent } from "./project-intent-classifier"; // Ajustado para importar do local correto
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
  step: string;
  expected: string;
  actual: string;
  status: "ok" | "warn" | "fail";
  error?: string;
};

export type DiagnosticInput = {
  prompt: string;
  categoryChosen?: string | null;
  blueprint?: any | null;
  auditorRan?: boolean;
  auditorBlocked?: boolean;
};

export type DiagnosticReport = {
  prompt: string;
  wantsSaas: boolean;
  inferredCategory: PipelineCategory | null;
  chosenCategory: PipelineCategory | null;
  niche: string | null;
  steps: DiagnosticStep[];
  rootCause: DiagnosticRootCause;
  recommendation: string;
};

export function diagnoseCreator(input: DiagnosticInput): DiagnosticReport {
  const prompt = (input.prompt || "").trim();
  const inferredCategory = inferPipelineCategory(prompt);
  const chosenCategory = normalizePipelineCategory(input.categoryChosen ?? null) ?? inferredCategory;
  const niche = detectNiche(prompt)?.slug ?? null;

  return {
    prompt,
    wantsSaas: prompt.toLowerCase().includes("saas"),
    inferredCategory,
    chosenCategory,
    niche,
    steps: [],
    rootCause: "NONE",
    recommendation: "Revisar logs do pipeline.",
  };
}
