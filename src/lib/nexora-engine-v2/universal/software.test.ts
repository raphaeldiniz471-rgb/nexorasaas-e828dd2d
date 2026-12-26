import { describe, expect, it } from "vitest";
import { compileSoftwarePackage, softwareManifest } from "./software";
import { nativeSemanticPlan } from "../saas/semantic-contract";
import { withNativeBusiness } from "../saas/native-business";
import { parseRequirements } from "../structure";
import { compileSemanticApp, auditCompiledApp } from "../saas/visual-compiler";
import { splitProject } from "../saas/exporter";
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
    expect(softwareManifest(p).execution).toBe("source_only");
    const html = compileSemanticApp({ plan: p, prompt, brand: "Caixa Certo" });
    expect(html).not.toBeNull();
    expect(auditCompiledApp(html!, p, prompt)).toEqual([]);
    expect(html).toContain('"software":{"version":"nexora.software.v1"');
    const exported = splitProject(html!, "Caixa Certo");
    expect(exported["software/modules/vendas/model.ts"]).toBe(files["modules/vendas/model.ts"]);
    mkdirSync("/tmp/browser/f1", { recursive: true });
    writeFileSync("/tmp/browser/f1/app.html", html!);
  });
  it("os módulos React e o cliente gerados compilam juntos", async () => {
    const files = compileSoftwarePackage(plan(), prompt, "Caixa Certo");
    const dir = "/tmp/f1-source-test";
    for (const [path, content] of Object.entries(files)) { const full = join(dir, path); mkdirSync(join(full, ".."), { recursive: true }); writeFileSync(full, content); }
    const result = await build({ entryPoints: [join(dir, "modules/vendas/View.tsx"), join(dir, "modules/vendas/repository.ts"), join(dir, "rules/check.js")], outdir: "/tmp/f1-source-test-output", write: false, bundle: true, platform: "browser", format: "esm", external: ["react"], jsx: "automatic" });
    expect(result.errors).toEqual([]);
    for (const [name, content] of Object.entries(files)) if (/\.tsx?$/.test(name)) expect((await transform(content, { loader: name.endsWith("tsx") ? "tsx" : "ts", jsx: "automatic" })).warnings).toEqual([]);
  });
  it("não compila contrato adulterado ou fora do escopo", () => {
    const p = plan();
    p.requirements.entities[0]!.slug = "../../escape";
    expect(() => compileSoftwarePackage(p, prompt, "X")).toThrow();
    expect(() => compileSoftwarePackage(plan(), prompt, "X", "not-a-project")).toThrow("INVALID_PROJECT");
  });
});
