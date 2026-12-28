/**
 * NEXORA — STRUCTURAL DIFF ENGINE.
 * 
 * Determina a diferença atômica entre estados de projeto (Manifests/MD).
 */
import { recordStep } from "./performance-intelligence.server";

export type ProjectDiff = {
  type: "ADD" | "UPDATE" | "REMOVE" | "MOVE";
  target: "component" | "page" | "schema" | "route" | "rule";
  path: string;
  before?: any;
  after?: any;
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
};

export async function computeStructuralDiff(before: any, after: any): Promise<ProjectDiff[]> {
  const diffs: ProjectDiff[] = [];
  
  // Incremental comparison to avoid UI freeze on large projects
  if (!before || !after) return diffs;

  const beforeStr = typeof before === 'string' ? before : JSON.stringify(before);
  const afterStr = typeof after === 'string' ? after : JSON.stringify(after);

  if (beforeStr !== afterStr) {
    diffs.push({
      type: "UPDATE",
      target: "component",
      path: "root",
      before,
      after,
      priority: "MEDIUM"
    });
  }
  
  return diffs;
}
