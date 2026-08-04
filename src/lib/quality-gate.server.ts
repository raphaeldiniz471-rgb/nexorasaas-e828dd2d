export const runWithQualityGate = async (opts: any) => {
  return opts.generate(1);
};
export const QualityGateFailure = Error;
export const evaluateSystemSpec = () => ({ score: 0, passed: false, issues: [] });
export const logQualityFallback = async () => {};
export const buildSemanticRetryDirective = () => "";
