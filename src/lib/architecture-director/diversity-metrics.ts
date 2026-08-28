/**
 * NEXORA V8 — MÉTRICAS DE DIVERSIDADE REAL.
 *
 * Nenhuma métrica é inventada: quando não há amostra suficiente ou o dado não
 * existe, o valor é literalmente "NOT_MEASURED".
 */
export type NotMeasured = "NOT_MEASURED";

export type DiversitySample = {
  label: string;
  planFingerprint?: string;
  tokenFingerprint?: string;
  architectureFingerprint?: string;
  domFingerprint?: string;
  visualFingerprint?: string;
  /** dimensões de token serializadas (family, container, radius, motion, ...) */
  tokenDimensions?: string[];
  /** sequência de kinds da home */
  sectionSequence?: string[];
  /** violações de constraint observadas nesta amostra */
  constraintViolations?: number;
  /** violações de autoridade do renderer observadas nesta amostra */
  rendererViolations?: number;
};

export type DiversityMetrics = {
  visualDiversityScore: number | NotMeasured;
  structuralDiversityScore: number | NotMeasured;
  tokenDiversityScore: number | NotMeasured;
  constraintComplianceScore: number | NotMeasured;
  rendererComplianceScore: number | NotMeasured;
  samples: number;
  duplicates: Array<{ a: string; b: string; dimension: string }>;
};

const uniqueRatio = (values: Array<string | undefined>): number | NotMeasured => {
  const present = values.filter((v): v is string => Boolean(v));
  if (present.length < 2) return "NOT_MEASURED";
  return Number((new Set(present).size / present.length).toFixed(3));
};

/** Diversidade média por dimensão de token (0 = todos iguais, 1 = todos distintos). */
function dimensionDiversity(samples: DiversitySample[]): number | NotMeasured {
  const withDims = samples.filter((s) => s.tokenDimensions?.length);
  if (withDims.length < 2) return "NOT_MEASURED";
  const width = Math.max(...withDims.map((s) => s.tokenDimensions!.length));
  let sum = 0;
  for (let i = 0; i < width; i++) {
    const col = withDims.map((s) => s.tokenDimensions![i] ?? "");
    sum += new Set(col).size / col.length;
  }
  return Number((sum / width).toFixed(3));
}

export function computeDiversityMetrics(samples: DiversitySample[]): DiversityMetrics {
  const duplicates: DiversityMetrics["duplicates"] = [];
  const dims: Array<[string, (s: DiversitySample) => string | undefined]> = [
    ["visualFingerprint", (s) => s.visualFingerprint],
    ["tokenFingerprint", (s) => s.tokenFingerprint],
    ["sectionSequence", (s) => s.sectionSequence?.join(">")],
  ];
  for (const [dim, get] of dims) {
    for (let i = 0; i < samples.length; i++) {
      for (let j = i + 1; j < samples.length; j++) {
        const a = get(samples[i]);
        const b = get(samples[j]);
        if (a && b && a === b) duplicates.push({ a: samples[i].label, b: samples[j].label, dimension: dim });
      }
    }
  }

  const totalConstraint = samples.reduce((n, s) => n + (s.constraintViolations ?? 0), 0);
  const totalRenderer = samples.reduce((n, s) => n + (s.rendererViolations ?? 0), 0);
  const measuredConstraint = samples.some((s) => s.constraintViolations !== undefined);
  const measuredRenderer = samples.some((s) => s.rendererViolations !== undefined);

  return {
    visualDiversityScore: uniqueRatio(samples.map((s) => s.visualFingerprint)),
    structuralDiversityScore: uniqueRatio(samples.map((s) => s.sectionSequence?.join(">"))),
    tokenDiversityScore: dimensionDiversity(samples),
    constraintComplianceScore: measuredConstraint
      ? Number((samples.filter((s) => (s.constraintViolations ?? 0) === 0).length / samples.length).toFixed(3))
      : "NOT_MEASURED",
    rendererComplianceScore: measuredRenderer
      ? Number((samples.filter((s) => (s.rendererViolations ?? 0) === 0).length / samples.length).toFixed(3))
      : "NOT_MEASURED",
    samples: samples.length,
    duplicates,
  };
}

export function diversityTotals(samples: DiversitySample[]) {
  return {
    constraintViolations: samples.reduce((n, s) => n + (s.constraintViolations ?? 0), 0),
    rendererViolations: samples.reduce((n, s) => n + (s.rendererViolations ?? 0), 0),
  };
}
