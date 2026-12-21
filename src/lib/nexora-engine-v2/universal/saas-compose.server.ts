/** Creator step: one composition call for the private dashboard of a compiled SaaS. Any failure keeps the native screen. */
import type { SemanticPlan } from "../saas/semantic-contract";
import { auditCompiledApp } from "../saas/visual-compiler";
import { applySaasSynthesis, saasSynthesisIR } from "./saas-bridge";
import { requestUniversalSynthesis } from "./synthesis.server";

export type ComposeResult = { applied: true; html: string; warnings: string[] } | { applied: false; reason: string };
export async function composeSaasDashboard(html: string, plan: SemanticPlan, prompt: string): Promise<ComposeResult> {
  try {
    const d = JSON.parse(html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}");
    if (typeof d.brand !== "string" || d.universal) return { applied: false, reason: "skipped" };
    const ir = saasSynthesisIR(plan, d.brand, prompt);
    const dash = ir.screens.filter(s => s.blocks.includes("dashboard") && s.access !== "public").map(s => s.id).slice(0, 1);
    if (!dash.length || !ir.entities.length) return { applied: false, reason: "no_dashboard" };
    const r = await requestUniversalSynthesis({ prompt, ir, screenIds: dash });
    if (!r.ok) return { applied: false, reason: r.reason };
    const out = applySaasSynthesis(html, r.synthesis, plan, d.brand, prompt);
    if (!out || auditCompiledApp(out, plan, prompt).length) return { applied: false, reason: "audit" };
    return { applied: true, html: out, warnings: r.synthesis.warnings.slice(0, 12) };
  } catch { return { applied: false, reason: "invalid" }; }
}
