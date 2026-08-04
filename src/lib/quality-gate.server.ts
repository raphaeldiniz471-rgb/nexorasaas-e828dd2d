export type QualityReport = { score: number; passed: boolean; issues: string[] };
export const runWithQualityGate = async (opts: any) => opts.generate(1);
export const QualityGateFailure = Error;
export const evaluateSystemSpec = (): QualityReport => ({ score: 0, passed: false, issues: [] });
export const logQualityFallback = async () => {};
export const buildSemanticRetryDirective = () => "";
