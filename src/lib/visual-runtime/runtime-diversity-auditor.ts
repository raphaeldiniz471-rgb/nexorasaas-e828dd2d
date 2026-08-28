/**
 * NEXORA V9 — DIVERSIDADE MEDIDA NO RUNTIME.
 *
 * Nada é inflado: sem amostra suficiente o valor é "NOT_MEASURED".
 */
import type { RuntimeFingerprint } from "./runtime-visual-fingerprint";
import { convergedDimensions, runtimeDistance } from "./runtime-visual-fingerprint";

export type NotMeasured = "NOT_MEASURED";

export type RuntimeDiversitySample = { label: string; niche?: string; fingerprint: RuntimeFingerprint };

export type RuntimeDiversityReport = {
  samples: number;
  averageDistance: number | NotMeasured;
  minDistance: number | NotMeasured;
  identicalPairs: Array<{ a: string; b: string }>;
  /** dimensões que NUNCA variaram na amostra — os pontos reais de convergência */
  convergentDimensions: string[];
  perDimensionDiversity: Record<string, number> | NotMeasured;
  crossNicheDistance: number | NotMeasured;
  sameNicheDistance: number | NotMeasured;
};

export function auditRuntimeDiversity(samples: RuntimeDiversitySample[]): RuntimeDiversityReport {
  if (samples.length < 2)
    return {
      samples: samples.length,
      averageDistance: "NOT_MEASURED",
      minDistance: "NOT_MEASURED",
      identicalPairs: [],
      convergentDimensions: [],
      perDimensionDiversity: "NOT_MEASURED",
      crossNicheDistance: "NOT_MEASURED",
      sameNicheDistance: "NOT_MEASURED",
    };

  const pairs: Array<{ a: RuntimeDiversitySample; b: RuntimeDiversitySample; d: number }> = [];
  for (let i = 0; i < samples.length; i++)
    for (let j = i + 1; j < samples.length; j++)
      pairs.push({ a: samples[i], b: samples[j], d: runtimeDistance(samples[i].fingerprint, samples[j].fingerprint) });

  const keys = Object.keys(samples[0].fingerprint.dimensions);
  const perDimensionDiversity: Record<string, number> = {};
  for (const k of keys) {
    const values = samples.map((s) => (s.fingerprint.dimensions as Record<string, string>)[k]);
    perDimensionDiversity[k] = Number((new Set(values).size / values.length).toFixed(3));
  }
  const convergent = keys.filter((k) => new Set(samples.map((s) => (s.fingerprint.dimensions as Record<string, string>)[k])).size === 1);

  const cross = pairs.filter((p) => p.a.niche && p.b.niche && p.a.niche !== p.b.niche);
  const same = pairs.filter((p) => p.a.niche && p.b.niche && p.a.niche === p.b.niche);
  const avg = (list: typeof pairs) => (list.length ? Number((list.reduce((a, p) => a + p.d, 0) / list.length).toFixed(3)) : ("NOT_MEASURED" as const));

  return {
    samples: samples.length,
    averageDistance: avg(pairs) as number,
    minDistance: Number(Math.min(...pairs.map((p) => p.d)).toFixed(3)),
    identicalPairs: pairs.filter((p) => p.d === 0).map((p) => ({ a: p.a.label, b: p.b.label })),
    convergentDimensions: convergent,
    perDimensionDiversity,
    crossNicheDistance: avg(cross),
    sameNicheDistance: avg(same),
  };
}

/** Convergência explícita entre dois runtimes (para diagnóstico dirigido). */
export function explainConvergence(a: RuntimeFingerprint, b: RuntimeFingerprint) {
  return { distance: runtimeDistance(a, b), shared: convergedDimensions(a, b) };
}
