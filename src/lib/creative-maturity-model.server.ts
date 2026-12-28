import { MasterDocument } from "./master-document.server";

export type MaturityLevel = "LEVEL 1 — Functional" | "LEVEL 2 — Professional" | "LEVEL 3 — Premium" | "LEVEL 4 — Agency" | "LEVEL 5 — Exceptional";

export function evaluateMaturity(md: MasterDocument): MaturityLevel {
  const score = 
    (md.identity?.valueProposition ? 20 : 0) +
    (md.identity?.positioning === "premium" ? 20 : 0) +
    (md.branding?.styles?.length > 1 ? 20 : 0) +
    (md.features?.modules?.length > 3 ? 20 : 0) +
    (md.rules?.automations?.length > 0 ? 20 : 0);

  if (score >= 90) return "LEVEL 5 — Exceptional";
  if (score >= 70) return "LEVEL 4 — Agency";
  if (score >= 50) return "LEVEL 3 — Premium";
  if (score >= 30) return "LEVEL 2 — Professional";
  return "LEVEL 1 — Functional";
}
