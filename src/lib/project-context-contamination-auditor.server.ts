/**
 * NEXORA — PROJECT CONTEXT CONTAMINATION AUDITOR V3.
 * Auditoria de contaminação SaaS para projetos APPLICATION baseada em contexto e regras persistentes.
 */
import { type ProjectIntent } from "./project-intent-classifier";
import { getArchitecturalKnowledge } from "./architectural-knowledge.server";

export type ContaminationLevel = "SAFE" | "WARNING" | "CONTAMINATED";

export interface DetailedIntent {
  intent: ProjectIntent;
  landingEnabled: boolean;
  reason?: string;
  provenance?: string;
}

export interface TraceEvidence {
  projectId: string;
  traceId: string;
  intent: ProjectIntent;
  provenance: "USER_REQUESTED" | "SAAS_SPEC" | "SYSTEM_POLICY" | "LEGACY" | "UNKNOWN";
  createdByBrain?: string;
  sourceRule?: string;
}

export type ContaminationFinding = {
  key: string;
  value: any;
  reason: string;
  level: ContaminationLevel;
  sourcePipeline?: string;
  origin?: string;
  trace?: TraceEvidence;
};

export type AuditContaminationResult = {
  ok: boolean;
  level: ContaminationLevel;
  score: number;
  findings: ContaminationFinding[];
  explanation: string;
  policyVersion: number;
  traceLog?: TraceEvidence[];
};

// Tokens que indicam domínios, mas podem ser legítimos se o contexto permitir.
const AMBIGUOUS_TOKENS = [
  "pricing", "subscription", "plan", "billing", "checkout", 
  "payment", "invoice", "account", "user", "tenant",
  "home", "signup", "login", "landing", "marketing", "funnel"
];

/**
 * NEXORA PHASE 3 — CONTEXT SCORE ENGINE
 * Avalia a pureza do projeto e rastreia a proveniência de cada elemento.
 */
export async function auditProjectContamination(
  intent: DetailedIntent | ProjectIntent | any,
  spec: any,
  traceLog: TraceEvidence[] = []
): Promise<AuditContaminationResult> {
  // Normalizar intent para DetailedIntent
  let detailed: DetailedIntent;
  
  if (typeof intent === "string") {
    detailed = { intent: intent as ProjectIntent, landingEnabled: intent !== "application" };
  } else if (intent && typeof intent === "object" && "intent" in intent) {
    detailed = intent as DetailedIntent;
  } else {
    // Fallback para tipos desconhecidos ou nulos
    detailed = { intent: "saas" as ProjectIntent, landingEnabled: true };
  }

  const isApplication = detailed.intent === "application";
  const findings: ContaminationFinding[] = [];
  // Modelo ADITIVO: 0 = puro, quanto maior, mais contaminado.
  let score = 0;

  await getArchitecturalKnowledge(detailed.intent);

  // 1. Intent Immutability & proveniência declarada no trace.
  if (Array.isArray(traceLog)) {
    for (const trace of traceLog) {
      if (trace.intent !== detailed.intent) {
        findings.push({
          key: "intent_mutation",
          value: { original: detailed.intent, mutant: trace.intent },
          reason: "INTENT_MUTATION_DETECTED: O intent foi alterado durante o pipeline.",
          level: "CONTAMINATED",
          trace,
        });
        score += 70;
      }
      if (isApplication && trace.provenance === "SAAS_SPEC") {
        findings.push({
          key: "provenance_violation",
          value: trace.provenance,
          reason: "SAAS_SPEC_IN_APPLICATION: Injeção de especificação SaaS em projeto APPLICATION.",
          level: "CONTAMINATED",
          trace,
        });
        score += 70;
      }
    }
  }

  // 2. Proveniência SaaS em qualquer profundidade do spec (evidência direta).
  if (isApplication && hasSaasProvenance(spec)) {
    findings.push({
      key: "provenance_violation",
      value: "SAAS",
      reason: "SAAS_PIPELINE_PROVENANCE: artefato originado do pipeline SaaS em contexto APPLICATION.",
      level: "CONTAMINATED",
    });
    score += 70;
  }

  // 3. Páginas e seções comerciais em APPLICATION.
  const pages = [
    ...(Array.isArray(spec?.blueprint?.pages) ? spec.blueprint.pages : []),
    ...(Array.isArray(spec?.pages) ? spec.pages : []),
    ...(Array.isArray(spec?.frontend?.screens) ? spec.frontend.screens : []),
  ];
  for (const page of pages) {
    const type = String(page?.type ?? "").toLowerCase();
    const slug = String(page?.slug ?? page?.route ?? page?.name ?? "").toLowerCase();

    if (isApplication && (type === "landing" || type === "marketing")) {
      findings.push({
        key: "commercial_page",
        value: slug || type,
        reason: "UNAUTHORIZED_LANDING_INJECTION: página comercial em APPLICATION.",
        level: "WARNING",
      });
      score += 50;
    }
    if (isApplication && ["landing", "pricing", "marketing", "home"].includes(slug)) {
      score += 20;
    }

    for (const section of Array.isArray(page?.sections) ? page.sections : []) {
      const kind = String(section?.kind ?? "").toLowerCase();
      if (isApplication && (kind === "pricing" || kind === "pricing_table" || kind === "plans")) {
        findings.push({
          key: "commercial_section",
          value: kind,
          reason: "COMMERCIAL_SECTION_IN_APPLICATION",
          level: "WARNING",
        });
        score += 30;
      }
    }
  }

  // 4. Tokens ambíguos: sinal fraco, jamais bloqueiam sozinhos (limitado e fora do score de bloqueio).
  const hardScore = score;
  if (isApplication) {
    const allText = JSON.stringify(spec ?? {}).toLowerCase();
    const tokens = AMBIGUOUS_TOKENS.filter((t) => allText.includes(t)).length;
    score += Math.min(tokens * 5, 20);
  }

  // Bloqueio somente com evidência forte: finding CONTAMINATED ou score estrutural >= 100.
  const contaminated = hardScore >= 100 || findings.some((f) => f.level === "CONTAMINATED");
  const level: ContaminationLevel = contaminated ? "CONTAMINATED" : score >= 40 ? "WARNING" : "SAFE";

  return {
    ok: !contaminated,
    level,
    score,
    findings,
    explanation: `Auditoria de contaminação Nexora V3 — Score: ${score}`,
    policyVersion: 3,
    traceLog,
  };
}

/** Detecta `sourcePipeline: "SAAS"` em qualquer profundidade do spec. */
function hasSaasProvenance(node: any, depth = 0): boolean {
  if (!node || typeof node !== "object" || depth > 8) return false;
  if (Array.isArray(node)) return node.some((n) => hasSaasProvenance(n, depth + 1));
  const own = node.sourcePipeline ?? node.pipeline ?? node.provenance;
  if (typeof own === "string" && own.toUpperCase() === "SAAS") return true;
  return Object.values(node).some((v) => hasSaasProvenance(v, depth + 1));
}

/**
 * Sanitiza a especificação de um aplicativo para garantir pureza.
 */
export function sanitizeApplicationSpec(spec: any): any {
  if (!spec) return spec;

  const clean = { ...spec };

  // Remove camadas comerciais indevidas se existirem
  if (clean.landing) delete clean.landing;
  if (clean.pricing) delete clean.pricing;
  if (clean.plans) delete clean.plans;

  const isCommercialPage = (p: any) => {
    const type = String(p?.type ?? "").toLowerCase();
    const slug = String(p?.slug ?? p?.route ?? "").toLowerCase();
    const provenance = String(p?.sourcePipeline ?? "").toUpperCase();
    return (
      provenance === "SAAS" ||
      type === "landing" ||
      type === "marketing" ||
      ["landing", "pricing", "marketing"].includes(slug)
    );
  };

  if (Array.isArray(clean.blueprint?.pages)) {
    clean.blueprint = {
      ...clean.blueprint,
      pages: clean.blueprint.pages.filter((p: any) => !isCommercialPage(p)),
    };
  }
  if (Array.isArray(clean.pages)) {
    clean.pages = clean.pages.filter((p: any) => !isCommercialPage(p));
  }

  // Limpa navigation de links externos/marketing
  if (clean.navigation?.items) {
    clean.navigation.items = clean.navigation.items.filter((item: any) => {
      const label = (item.label || "").toLowerCase();
      const slug = (item.slug || "").toLowerCase();
      return !["home", "landing", "pricing", "planos", "preços"].includes(label) && 
             !["home", "landing", "pricing", "planos"].includes(slug);
    });
  }

  return clean;
}

