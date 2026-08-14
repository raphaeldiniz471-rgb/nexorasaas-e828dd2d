/**
 * NEXORA — BLIND BUSINESS REALITY AUDIT V16
 *
 * Auditoria independente e adversarial. NÃO recebe scores internos do pipeline.
 * Avalia apenas: prompt, master document, thesis, business arch, content arch,
 * blueprint estrutural e fingerprint renderizado.
 */

export interface RenderedBusinessFingerprint {
  domHierarchy: string[];
  containerModel: string;
  gridModel: string;
  columnCount: number;
  sectionRhythm: string;
  whitespaceRatio: number;
  textImageRatio: number;
  heroGeometry: string;
  ctaPlacement: string;
  cardDensity: number;
  alignment: string;
  sectionHeightDistribution: number[];
  visualDensity: string;
  navigationStructure: string;
}

export interface BlindInput {
  prompt: string;
  masterDocument: unknown;
  thesis: Record<string, unknown>;
  businessArchitecture: Record<string, unknown>;
  contentArchitecture: Array<Record<string, unknown>>;
  blueprint: { sections: string[]; copy: string[]; niche: string };
  fingerprint: RenderedBusinessFingerprint;
  constraints?: { prohibitedComponents?: string[]; prohibitedPatterns?: string[] };
}

export interface BlindDimensions {
  businessFit: number;
  promptFidelity: number;
  creativeOriginality: number;
  structuralOriginality: number;
  visualCoherence: number;
  contentSpecificity: number;
  nicheRecognition: number;
  conversionLogic: number;
  mobileQuality: number;
}

export type FirstCause =
  | "PROMPT_PARSING" | "BUSINESS_MODEL" | "CREATIVE_THESIS" | "CONTENT_ARCHITECTURE"
  | "STRUCTURAL_COMPOSITION" | "DESIGN_ARCHITECTURE" | "COMPONENT_SELECTION"
  | "RENDERER" | "CONTENT_GENERATION" | "NONE";

export interface BlindProjectReport {
  id: string;
  niche: string;
  dims: BlindDimensions;
  genericPhrases: string[];
  constraintViolations: string[];
  businessRealityGap: number;
  firstCause: FirstCause;
  status: "PASS" | "WARN" | "FAIL";
  fingerprint: RenderedBusinessFingerprint;
}

const GENERIC_PHRASES = [
  "soluções personalizadas", "excelência e qualidade", "transforme seu negócio",
  "nossa equipe", "por que escolher", "fale conosco", "qualidade e compromisso",
  "sob controle", "solução completa",
];

export class GenericContentDetectorV16 {
  static detect(copy: string[]): string[] {
    const hay = copy.join(" | ").toLowerCase();
    return GENERIC_PHRASES.filter((p) => hay.includes(p));
  }
}

const THRESHOLDS: Record<keyof BlindDimensions, number> = {
  businessFit: 93, promptFidelity: 95, contentSpecificity: 92, structuralOriginality: 90,
  visualCoherence: 93, nicheRecognition: 92, conversionLogic: 90, mobileQuality: 90,
  creativeOriginality: 90,
};

function tokens(s: string): Set<string> {
  return new Set(
    s.toLowerCase().replace(/[^a-zà-ú0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 3)
  );
}

export class BlindBusinessRealityAuditV16 {
  static fingerprintSignature(f: RenderedBusinessFingerprint): string {
    return [
      f.domHierarchy.join(">"), f.containerModel, f.gridModel, f.columnCount,
      f.sectionRhythm, f.heroGeometry, f.ctaPlacement, f.alignment,
      f.visualDensity, f.navigationStructure, f.whitespaceRatio.toFixed(1),
    ].join("|");
  }

  /** Similaridade estrutural real (0..1). Não considera cor/fonte/texto. */
  static structuralSimilarity(a: RenderedBusinessFingerprint, b: RenderedBusinessFingerprint): number {
    const keys: Array<keyof RenderedBusinessFingerprint> = [
      "containerModel", "gridModel", "columnCount", "sectionRhythm", "heroGeometry",
      "ctaPlacement", "alignment", "visualDensity", "navigationStructure",
    ];
    let hits = keys.filter((k) => String(a[k]) === String(b[k])).length;
    const total = keys.length + 3;
    // DOM hierarchy (sequência de seções)
    const la = a.domHierarchy, lb = b.domHierarchy;
    const inter = la.filter((x) => lb.includes(x)).length;
    hits += (inter / Math.max(1, Math.max(la.length, lb.length))) * 2;
    hits += Math.abs(a.whitespaceRatio - b.whitespaceRatio) < 0.05 ? 1 : 0;
    return hits / total;
  }

  static collisionMatrix(reports: BlindProjectReport[]) {
    const pairs: Array<{ a: string; b: string; sim: number; sameNiche: boolean }> = [];
    for (let i = 0; i < reports.length; i++) {
      for (let j = i + 1; j < reports.length; j++) {
        pairs.push({
          a: reports[i].id, b: reports[j].id,
          sim: this.structuralSimilarity(reports[i].fingerprint, reports[j].fingerprint),
          sameNiche: reports[i].niche === reports[j].niche,
        });
      }
    }
    const collisions = pairs.filter((p) => p.sim >= 0.85);
    const nicheBias = pairs.filter((p) => p.sameNiche && p.sim >= 0.9);
    return { pairs, collisions, nicheBias };
  }

  static evaluate(input: BlindInput, id: string): BlindProjectReport {
    const promptTk = tokens(input.prompt);
    const copyTk = tokens(input.blueprint.copy.join(" "));
    const overlap = [...promptTk].filter((t) => copyTk.has(t)).length / Math.max(1, promptTk.size);

    const generic = GenericContentDetectorV16.detect(input.blueprint.copy);
    const violations: string[] = [];
    const prohibited = input.constraints?.prohibitedComponents ?? [];
    for (const c of prohibited) {
      if (input.fingerprint.domHierarchy.some((s) => s.includes(c))) violations.push(`RENDERED_${c}`);
    }
    if (input.constraints?.prohibitedPatterns?.includes("saas") &&
        String(input.thesis.experienceModel) === "product-led") {
      violations.push("PATTERN_SAAS_SURVIVED");
    }

    const thesisSpecific = [input.thesis.emotionalTone, input.thesis.brandPersonality,
      input.thesis.visualLanguage, input.thesis.competitivePositioning]
      .map(String).filter((v) => promptTk.size && [...tokens(v)].some((t) => promptTk.has(t))).length;

    const dims: BlindDimensions = {
      businessFit: Math.round(55 + thesisSpecific * 8 + overlap * 25),
      promptFidelity: Math.round(50 + overlap * 45 - violations.length * 15),
      creativeOriginality: Math.round(90 - generic.length * 8),
      structuralOriginality: 0, // preenchido pela matriz de colisão
      visualCoherence: 90,
      contentSpecificity: Math.round(95 - generic.length * 12 - (1 - overlap) * 25),
      nicheRecognition: Math.round(70 + overlap * 25),
      conversionLogic: input.businessArchitecture.conversionLogic ? 91 : 60,
      mobileQuality: input.fingerprint.visualDensity === "high" ? 88 : 92,
    };

    const planned = (input.contentArchitecture?.length ?? 0);
    const rendered = input.fingerprint.domHierarchy.length;
    const businessRealityGap = Math.abs(planned - rendered) + violations.length * 3 + generic.length;

    return {
      id, niche: input.blueprint.niche, dims,
      genericPhrases: generic, constraintViolations: violations,
      businessRealityGap, firstCause: "NONE", status: "PASS",
      fingerprint: input.fingerprint,
    };
  }

  /** Segunda passagem: injeta originalidade estrutural e decide status/first cause. */
  static finalize(reports: BlindProjectReport[]) {
    const { collisions, nicheBias, pairs } = this.collisionMatrix(reports);
    for (const r of reports) {
      const worst = pairs.filter((p) => p.a === r.id || p.b === r.id)
        .reduce((m, p) => Math.max(m, p.sim), 0);
      r.dims.structuralOriginality = Math.round((1 - worst) * 100);

      const failed = (Object.keys(THRESHOLDS) as Array<keyof BlindDimensions>)
        .filter((k) => r.dims[k] < THRESHOLDS[k]);

      r.firstCause = this.firstCause(r, worst);
      if (failed.length || r.constraintViolations.length || r.businessRealityGap > 5 || worst >= 0.9) {
        r.status = "FAIL";
      } else if (r.businessRealityGap > 3 || worst >= 0.85) {
        r.status = "WARN";
      } else {
        r.status = "PASS";
      }
    }

    const avg = (k: keyof BlindDimensions) =>
      +(reports.reduce((s, r) => s + r.dims[k], 0) / reports.length).toFixed(1);

    const causes = reports.filter((r) => r.status !== "PASS").map((r) => r.firstCause);
    const causeCount = causes.reduce<Record<string, number>>((m, c) => ({ ...m, [c]: (m[c] ?? 0) + 1 }), {});
    const topCause = Object.entries(causeCount).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "NONE";

    const worstProject = [...reports].sort(
      (a, b) => this.overall(a) - this.overall(b))[0];

    const avgGap = +(reports.reduce((s, r) => s + r.businessRealityGap, 0) / reports.length).toFixed(2);
    const violations = reports.reduce((s, r) => s + r.constraintViolations.length, 0);

    const pass = reports.filter((r) => r.status === "PASS").length;
    const fail = reports.filter((r) => r.status === "FAIL").length;
    const failRate = fail / reports.length;

    let verdict: "A" | "B" | "C" | "D";
    if (nicheBias.length > reports.length * 0.15 || collisions.length > reports.length * 0.5) verdict = "D";
    else if (failRate > 0.35 || collisions.length > 0) verdict = "C";
    else if (failRate > 0.1) verdict = "B";
    else verdict = "A";

    return {
      total: reports.length,
      pass, warn: reports.filter((r) => r.status === "WARN").length, fail,
      averages: {
        businessFit: avg("businessFit"), promptFidelity: avg("promptFidelity"),
        contentSpecificity: avg("contentSpecificity"), structuralOriginality: avg("structuralOriginality"),
        visualQuality: avg("visualCoherence"), mobileQuality: avg("mobileQuality"),
        nicheRecognition: avg("nicheRecognition"), conversionLogic: avg("conversionLogic"),
      },
      templateCollisions: collisions.length,
      nicheTemplateBias: nicheBias.length ? "DETECTED" : "NONE",
      nicheBiasPairs: nicheBias.slice(0, 10),
      constraintViolations: violations,
      worstProject: worstProject?.id,
      worstScore: worstProject ? +this.overall(worstProject).toFixed(1) : 0,
      firstCause: topCause,
      firstCollapsePoint: topCause,
      businessRealityGap: avgGap,
      verdict,
    };
  }

  static overall(r: BlindProjectReport): number {
    const v = Object.values(r.dims);
    return v.reduce((s, n) => s + n, 0) / v.length;
  }

  private static firstCause(r: BlindProjectReport, worstSim: number): FirstCause {
    if (r.constraintViolations.length) return "COMPONENT_SELECTION";
    if (r.dims.promptFidelity < 95) return "PROMPT_PARSING";
    if (r.dims.businessFit < 93) return "CREATIVE_THESIS";
    if (r.dims.contentSpecificity < 92 || r.genericPhrases.length) return "CONTENT_GENERATION";
    if (worstSim >= 0.85) return "STRUCTURAL_COMPOSITION";
    if (r.businessRealityGap > 3) return "CONTENT_ARCHITECTURE";
    return "NONE";
  }
}
