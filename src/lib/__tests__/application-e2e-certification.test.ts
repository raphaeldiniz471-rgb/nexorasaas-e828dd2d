import { describe, it, expect, vi } from "vitest";
import { runApplicationPipeline } from "../application-engine.server";
import { resolveProjectType, requiresInterview } from "../project-type-router.server";

describe("NEXORA — APPLICATION ENGINE FINAL CERTIFICATION (E2E MOCK)", () => {
  const prompt = "Crie um aplicativo web chamado FinanceFlow focado em controle financeiro pessoal com RLS.";

  it("APPLICATION ROUTER: PASS", () => {
    const res = resolveProjectType(prompt);
    expect(res.route).toBe("application");
    expect(res.intent).toBe("application");
  });

  it("INTENT LOCK: PASS", () => {
    const res = resolveProjectType("melhore meu site", { projectIntent: "application" });
    expect(res.route).toBe("application");
    expect(res.intent).toBe("application");
    expect(res.source).toBe("intent_lock");
  });

  it("INTERVIEW BYPASS: PASS", () => {
    expect(requiresInterview(prompt)).toBe(false);
  });

  it("APPLICATION ENGINE & SPEC: PASS", async () => {
    const outcome = await runApplicationPipeline(prompt, {});
    expect(outcome.status).toBe("APPROVED");
    expect(outcome.application.engine).toBe("ApplicationEngine");
    expect(outcome.application.spec.appName).toBe("FinanceFlow");
    expect(outcome.application.spec.entities.some(e => e.name === "transactions")).toBe(true);
    expect(outcome.application.spec.entities.some(e => e.name === "categories")).toBe(true);
  });

  it("DATABASE & RLS POLICY: PASS", async () => {
    const outcome = await runApplicationPipeline(prompt, {});
    const db = (outcome.spec as any).applicationDatabase;
    expect(db.tables.length).toBeGreaterThan(0);
    expect(db.tables.every((t: any) => t.rls.enabled)).toBe(true);
    expect(db.multiTenant).toBe(false); // prompt diz 'pessoal'
  });

  it("FRONTEND & BACKEND MANIFESTS: PASS", async () => {
    const outcome = await runApplicationPipeline(prompt, {});
    const ui = (outcome.spec as any).applicationUi;
    const backend = (outcome.spec as any).applicationBackend;
    
    expect(ui.screens.some((s: any) => s.kind === "dashboard")).toBe(true);
    expect(ui.screens.some((s: any) => s.entity === "transactions")).toBe(true);
    expect(backend.serverFunctions.some((f: any) => f.name.toLowerCase().includes("transaction"))).toBe(true);
  });

  it("QUALITY ENGINE (APPLICATION-SPECIFIC): PASS", async () => {
    const outcome = await runApplicationPipeline(prompt, {});
    const quality = outcome.application.quality;
    expect(quality.ok).toBe(true);
    expect(quality.checks.some(c => c.id === "MARKETING_LANDING" && c.status === "NOT_APPLICABLE")).toBe(true);
    expect(quality.checks.some(c => c.id === "BILLING" && c.status === "NOT_APPLICABLE")).toBe(true);
  });

  it("SAAS CONTAMINATION TEST: NONE", async () => {
    const outcome = await runApplicationPipeline(prompt, {});
    const ui = (outcome.spec as any).applicationUi;
    const forbidden = ui.forbidden;
    const screens = ui.screens.map((s: any) => s.route);
    
    forbidden.forEach((f: string) => {
      expect(screens.some((s: string) => s.includes(f))).toBe(false);
    });
  });
});
