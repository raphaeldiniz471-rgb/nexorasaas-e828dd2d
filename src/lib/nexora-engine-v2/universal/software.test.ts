import { describe, expect, it } from "vitest";
import { compileSoftwarePackage, softwareManifest } from "./software";
import { buildProjectContract } from "./project-contract";
import { buildUniversalIR } from "../ir/builder";
import { resolveArtDirection } from "./art-direction";
import { compileGenerativeInterface } from "./generative-compiler";
import { nativeSemanticPlan } from "../saas/semantic-contract";
import { withNativeBusiness } from "../saas/native-business";
import { compileFormula, parseRequirements } from "../structure";
import { businessBindings, guardViolation } from "../saas/business-execution";
import { compileSemanticApp, auditCompiledApp } from "../saas/visual-compiler";
import { isSoftwarePackageIntact, splitProject } from "../saas/exporter";
import { build, transform } from "esbuild";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
const prompt = `Crie o Caixa Certo: sistema de vendas.\nVendas (Cliente, Valor: dinheiro, Valor do desconto: dinheiro, Quantidade: número, Data do pedido: data, Data de entrega: data, Status: Aberto, Pago, Entregue, Cancelado).\nO valor do desconto não pode ser maior que o valor.\nA quantidade deve ser maior que zero.\nA data de entrega não pode ser anterior à data do pedido.\nDepois de entregue a venda não pode ser alterada nem excluída.\nO status da venda não pode voltar de Pago para Aberto.`;
const plan = () => withNativeBusiness(nativeSemanticPlan(parseRequirements(prompt), prompt), prompt);

describe("pacote de software modular", () => {
  it("gera fontes separadas sem trocar o desenho publicado", () => {
    const p = plan(), files = compileSoftwarePackage(p, prompt, "Caixa Certo");
    expect(files["modules/vendas/model.ts"]).toContain('"valor"?: number | null');
    expect(files["modules/vendas/View.tsx"]).toContain("<Records");
    expect(files["modules/vendas/repository.ts"]).toContain('client.put("vendas", row)');
    expect(files["data/schema.sql"]).toContain("enable row level security");
    expect(JSON.parse(files["rules/bindings.json"] ?? "{}").guards).toHaveLength(5);
    expect(softwareManifest(p).execution).toBe("isolated_react");
    const html = compileSemanticApp({ plan: p, prompt, brand: "Caixa Certo" });
    expect(html).not.toBeNull();
    expect(auditCompiledApp(html!, p, prompt)).toEqual([]);
    expect(html).toContain('"software":{"version":"nexora.software.v1"');
    const exported = splitProject(html!, "Caixa Certo");
    expect(exported["software/modules/vendas/model.ts"]).toBe(files["modules/vendas/model.ts"]);
    mkdirSync("/tmp/browser/f1", { recursive: true });
    writeFileSync("/tmp/browser/f1/app.html", html!);
  });
  it("integra a interface universal da Fase 4 ao módulo owner e ao cliente validado", async () => {
    const ir = buildUniversalIR({ prompt, brand: "Caixa Certo" });
    const contract = buildProjectContract({ prompt, brand: "Caixa Certo", ir });
    const generated = compileGenerativeInterface(contract, resolveArtDirection(contract));
    const files = compileSoftwarePackage(plan(), prompt, "Caixa Certo", undefined, generated);
    const manifest = JSON.parse(files["manifest.json"] ?? "{}") as {
      modules: Array<{ id: string; view: string }>;
      screens: Array<{ module: string | null; audience: string }>;
    };
    const module = manifest.modules.find(item => item.id === "nexora_universal");
    expect(module?.view).toBe("modules/nexora_universal/View.tsx");
    expect(manifest.screens.some(screen => screen.module === "nexora_universal" && screen.audience === "owner")).toBe(true);
    expect(files[module!.view]).toContain('return client.list(entity)');
    expect(files[module!.view]).toContain('return client.put(entity');
    expect(files[module!.view]).toContain('return client.remove(entity, id)');
    expect(files[module!.view]).toContain("allowedEntities");
    expect(files["ui/MainInterface.tsx"]).toContain('onAction("records.list"');
    expect(files["ui/MainInterface.tsx"]).toContain("for(const entity of entityIds)");
    expect(files["ui/MainInterface.tsx"]).not.toContain("Promise.all(entityIds");
    expect(files["ui/MainInterface.tsx"]).toContain("Dados cadastrados");
    expect(files["ui/MainInterface.tsx"]).toContain("initialEntity={selectedEntity}");
    expect(files["ui/OperationsDrawer.tsx"]).toContain("Tipo de cadastro");
    expect(files["ui/OperationsDrawer.tsx"]).toContain("initialEntity");
    expect(files["styles/generative.css"]).toContain(".nu-shell-sidebar");
    const dir = "/tmp/phase4-runtime-bridge-test";
    for (const [path, content] of Object.entries(files)) {
      const full = join(dir, path);
      mkdirSync(join(full, ".."), { recursive: true });
      writeFileSync(full, content);
    }
    const result = await build({
      entryPoints: [join(dir, module!.view)],
      outdir: "/tmp/phase4-runtime-bridge-output",
      write: false,
      bundle: true,
      platform: "browser",
      format: "esm",
      external: ["react"],
      jsx: "automatic",
    });
    expect(result.errors).toEqual([]);
  });

  it("reconstrói os mesmos artefatos generativos a partir do IR persistido", () => {
    const ir = buildUniversalIR({ prompt, brand: "Caixa Certo" });
    const originalContract = buildProjectContract({ prompt, brand: "Caixa Certo", ir });
    const persistedContract = buildProjectContract({ prompt: originalContract.originalPrompt, brand: originalContract.brand, ir });
    const originalUi = compileGenerativeInterface(originalContract, resolveArtDirection(originalContract));
    const rebuiltUi = compileGenerativeInterface(persistedContract, resolveArtDirection(persistedContract));
    expect(rebuiltUi).toEqual(originalUi);
    expect(compileSoftwarePackage(plan(), prompt, "Caixa Certo", undefined, rebuiltUi)).toEqual(
      compileSoftwarePackage(plan(), prompt, "Caixa Certo", undefined, originalUi),
    );
  });

  it("gera listagens e formulários independentes para todas as entidades", () => {
    const multiPrompt = "Crie um SaaS de clínica.\nPacientes (nome, telefone)\nConsultas (data, paciente)";
    const multiPlan = withNativeBusiness(nativeSemanticPlan(parseRequirements(multiPrompt), multiPrompt), multiPrompt);
    const ir = buildUniversalIR({ prompt: multiPrompt });
    const contract = buildProjectContract({ prompt: multiPrompt, brand: "Clínica", ir });
    const generated = compileGenerativeInterface(contract, resolveArtDirection(contract));
    const files = compileSoftwarePackage(multiPlan, multiPrompt, "Clínica", undefined, generated);
    expect(files["ui/MainInterface.tsx"]).toContain('records["pacientes"]');
    expect(files["ui/MainInterface.tsx"]).toContain('records["consultas"]');
    expect(files["ui/OperationsDrawer.tsx"]).toContain('value={entity}');
    expect(files["ui/OperationsDrawer.tsx"]).toContain('hidden={entity!=="pacientes"}');
    expect(files["ui/OperationsDrawer.tsx"]).toContain('disabled={entity!=="consultas"}');
    expect(files["modules/nexora_universal/View.tsx"]).toContain('"pacientes","consultas"');
  });

  it("os módulos React e o cliente gerados compilam juntos", async () => {
    const files = compileSoftwarePackage(plan(), prompt, "Caixa Certo");
    const dir = "/tmp/f1-source-test";
    for (const [path, content] of Object.entries(files)) { const full = join(dir, path); mkdirSync(join(full, ".."), { recursive: true }); writeFileSync(full, content); }
    const result = await build({ entryPoints: [join(dir, "modules/vendas/View.tsx"), join(dir, "modules/vendas/repository.ts"), join(dir, "rules/check.js")], outdir: "/tmp/f1-source-test-output", write: false, bundle: true, platform: "browser", format: "esm", external: ["react"], jsx: "automatic" });
    expect(result.errors).toEqual([]);
    for (const [name, content] of Object.entries(files)) if (/\.tsx?$/.test(name)) expect((await transform(content, { loader: name.endsWith("tsx") ? "tsx" : "ts", jsx: "automatic" })).warnings).toEqual([]);
  });
  it("compila fórmulas somente com campos numéricos existentes", () => {
    const fields = [
      { name: "valor", label: "Valor", type: "money" as const, required: true },
      { name: "quantidade", label: "Quantidade", type: "number" as const, required: true },
      { name: "nome", label: "Nome", type: "text" as const, required: false },
    ];
    expect(compileFormula("Valor * Quantidade", fields)).toBeTruthy();
    expect(compileFormula("Valor * CampoInexistente", fields)).toBeNull();
    expect(compileFormula("Valor * Nome", fields)).toBeNull();
    expect(compileFormula("Valor * (Quantidade + 2)", fields)).toBeTruthy();
    expect(compileFormula("Valor; alert(1)", fields)).toBeNull();
  });
  it("bloqueia transições de status explicitamente proibidas", () => {
    const p = plan();
    const business = p.semantic.business!;
    const forward = business.guards?.find((g) => g.kind === "forward");
    expect(forward?.kind).toBe("forward");
    if (!forward || forward.kind !== "forward") throw new Error("Regra forward ausente");
    forward.disallowed = [{ from: "Aberto", to: "Entregue" }];
    const bindings = businessBindings(business, p.requirements);
    const rule = bindings.guards.find((g) => g.kind === "forward");
    expect(rule?.kind).toBe("forward");
    if (!rule || rule.kind !== "forward") throw new Error("Binding forward ausente");
    expect(rule.disallowed).toEqual([{ from: "Aberto", to: "Entregue" }]);
    expect(guardViolation(rule, "put", { status: "Entregue" }, { status: "Aberto" })).toBe(true);
    expect(guardViolation(rule, "put", { status: "Pago" }, { status: "Aberto" })).toBe(false);
  });
  it("não compila contrato adulterado ou fora do escopo", () => {
    const p = plan();
    p.requirements.entities[0]!.slug = "../../escape";
    expect(() => compileSoftwarePackage(p, prompt, "X")).toThrow();
    expect(() => compileSoftwarePackage(plan(), prompt, "X", "not-a-project")).toThrow("INVALID_PROJECT");
  });
  it("mantém manifesto, módulos e caminhos de arquivos em correspondência exata", () => {
    const p = plan(), files = compileSoftwarePackage(p, prompt, "Caixa Certo");
    const manifest = JSON.parse(files["manifest.json"]!) as {
      version: string; execution: string;
      modules: { id: string; model: string; repository: string; view: string; fields: number }[];
      screens: { id: string; module: string | null }[];
    };
    expect(manifest.version).toBe("nexora.software.v1");
    expect(manifest.execution).toBe("isolated_react");
    expect(manifest.modules.map(m => m.id)).toEqual(p.requirements.entities.map(e => e.slug));
    expect(new Set(manifest.modules.map(m => m.id)).size).toBe(manifest.modules.length);
    for (const module of manifest.modules) {
      expect(files[module.model]).toContain("export type RecordData");
      expect(files[module.repository]).toContain("export const repository");
      expect(files[module.view]).toContain("export function View");
      for (const path of [module.model, module.repository, module.view]) {
        expect(path.startsWith("/") || path.split("/").includes("..")).toBe(false);
      }
    }
    for (const screen of manifest.screens) {
      expect(screen.id).toBeTruthy();
      if (screen.module) expect(p.requirements.entities.some(e => e.slug === screen.module || e.label === screen.module)).toBe(true);
    }
  });

  it("aceita somente pacote idêntico ao recompilado, sem caminhos ou bytes adulterados", () => {
    const compiled = compileSoftwarePackage(plan(), prompt, "Caixa Certo");
    expect(isSoftwarePackageIntact({ ...compiled }, compiled)).toBe(true);
    expect(isSoftwarePackageIntact({ ...compiled, "modules/vendas/model.ts": compiled["modules/vendas/model.ts"] + "\n// adulterado" }, compiled)).toBe(false);
    expect(isSoftwarePackageIntact({ ...compiled, "../fora.ts": "export {};" }, compiled)).toBe(false);
    expect(isSoftwarePackageIntact({ ...compiled, "modules/extra/View.tsx": "export {};" }, compiled)).toBe(false);
    expect(isSoftwarePackageIntact({ ...compiled, "manifest.json": JSON.stringify({ version: "nexora.software.v0", execution: "isolated_react" }) }, compiled)).toBe(false);
  });

});
