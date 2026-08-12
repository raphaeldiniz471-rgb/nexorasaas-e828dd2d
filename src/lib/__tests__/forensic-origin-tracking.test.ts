import { describe, it, expect } from "vitest";
import { runApplicationPipeline } from "../application-engine.server";
import { buildApplicationSpecification } from "../application-spec.server";

describe("Forensic Origin Tracking", () => {
  it("should identify the first stage where marketing pages appear", async () => {
    const prompt = "Criar um aplicativo simples de To-do list.";
    
    console.log("\n[FORENSIC] Step 1: Spec Generation");
    const spec = buildApplicationSpecification(prompt, { projectIntent: "application" });
    console.log("[FORENSIC] Spec Screens:", spec.screens);

    console.log("\n[FORENSIC] Step 2: Pipeline Execution");
    const outcome = await runApplicationPipeline(prompt, { projectIntent: "application" });

    console.log("\n[FORENSIC] Step 3: Stage Analysis");
    for (const stage of outcome.stages) {
      if (stage.artifact) {
        const art = stage.artifact as any;
        const pages = art.pages || (Array.isArray(art) && art.some((p:any) => p.slug) ? art : []);
        if (pages.length > 0) {
          pages.forEach((p: any) => {
            const isMarketing = (p.type === 'landing' || p.type === 'marketing' || p.slug === 'landing' || p.slug === '');
            if (isMarketing) {
              console.log(`[!] MARKETING PAGE DETECTED at stage: ${stage.stage}`);
              console.log(`    Page: ${p.slug} | Origin: ${p.meta?.origin || 'unknown'}`);
              console.log(`    Evidence: ${JSON.stringify(p.meta?.evidence || [])}`);
            }
          });
        }
      }
    }
  });
});
