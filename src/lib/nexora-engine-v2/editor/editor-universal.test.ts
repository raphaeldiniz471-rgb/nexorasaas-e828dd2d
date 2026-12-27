import { describe, expect, it } from "vitest";
import { compileFormula, parseRequirements } from "../structure";
import { nativeSemanticPlan } from "../saas/semantic-contract";
import { compileSemanticApp } from "../saas/visual-compiler";
import { editV2 } from "./index";
import { classifyEditIntent } from "./route";
import { softwarePublishedDocument } from "../universal/software-runtime";

const prompt = "Gestor Comercial. Clientes (Nome, Telefone). Vendas (Valor, Quantidade).";
const prefix = "sx_v2aabbccddee";
const requirements = parseRequirements(prompt);
const tables = Object.fromEntries(requirements.entities.map((entity) => [entity.slug, `${prefix}_${entity.slug}`]));
const plan = nativeSemanticPlan({ ...requirements, tables }, prompt);
const original = compileSemanticApp({ brand: "Gestor Comercial", prompt, plan });
if (!original) throw new Error("Fixture de SaaS inválida");

type SavedData = {
  brand: string;
  ent: Array<{ slug: string; label: string; fields: Array<{ name: string; label: string; type: string; expr?: string }> }>;
  tables: Record<string, string>;
  tokens?: { primary?: string; mode?: string };
  software?: Record<string, string>;
};
const data = (html: string) => {
  const raw = /<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/.exec(html)?.[1];
  if (!raw) throw new Error("Contrato #nx-data ausente");
  return JSON.parse(raw) as SavedData;
};

describe("editor universal — frentes C e D", () => {
  it("classifica perguntas, aparência, estrutura e mídia sem executar a ação", () => {
    expect(classifyEditIntent("Como funciona o cadastro de vendas?")).toBe("question");
    expect(classifyEditIntent("mude a cor para verde e use tema escuro")).toBe("design");
    expect(classifyEditIntent("adicione a tela Fornecedores com Nome, CNPJ e Telefone")).toBe("structure");
    expect(classifyEditIntent("troque a foto do produto por esta imagem")).toBe("media");
    expect(classifyEditIntent("mude a cor para verde", 1)).toBe("design");
    expect(classifyEditIntent("adicione uma tela e mude a cor para verde", 1)).toBe("structure");
  });

  it("cria Fornecedores e sincroniza só o módulo alterado no pacote modular", () => {
    const baseline = editV2(original, "mude a cor principal para azul");
    const before = data(baseline.html);
    const result = editV2(baseline.html, "adicione a tela Fornecedores com Nome, CNPJ e Telefone");
    expect(result.changes.join(" ")).toContain("Fornecedores");
    const saved = data(result.html);
    expect(saved.software!["modules/clientes/View.tsx"]).toBe(before.software!["modules/clientes/View.tsx"]);
    const suppliers = saved.ent.find((entity) => entity.slug === "fornecedores");
    expect(suppliers?.fields.map((field) => field.label)).toEqual(["Nome", "CNPJ", "Telefone"]);
    expect(saved.software).toBeDefined();
    expect(JSON.parse(saved.software!["manifest.json"]!).modules.map((module: { id: string }) => module.id)).toContain("fornecedores");
    expect(saved.software!["rules/check.js"]).toContain("export function check");
    expect(saved.software!["modules/fornecedores/View.tsx"]).toContain("Fornecedores");
  });

  it("adiciona Total = Valor * Quantidade apenas como fórmula validada no módulo Vendas", () => {
    const baseline = editV2(original, "mude a cor principal para azul");
    const before = data(baseline.html);
    const result = editV2(baseline.html, "adicione o campo Total = Valor * Quantidade em Vendas");
    const saved = data(result.html);
    expect(saved.software!["modules/clientes/View.tsx"]).toBe(before.software!["modules/clientes/View.tsx"]);
    const sales = saved.ent.find((entity) => entity.slug === "vendas");
    const total = sales?.fields.find((field) => field.label === "Total");
    expect(total?.type).toBe("calc");
    expect(total?.expr).toBeTruthy();
    expect(compileFormula("Valor * Quantidade", sales!.fields as never)).not.toBeNull();
    expect(saved.software!["modules/vendas/View.tsx"]).toContain("Total");
  });

  it("aplica cor e tema escuro sem perder o pacote modular", () => {
    const result = editV2(original, "mude a cor para verde e use tema escuro");
    const saved = data(result.html);
    expect(saved.tokens).toMatchObject({ primary: "#22c55e", mode: "dark" });
    expect(saved.software?.["manifest.json"]).toBeTruthy();
  });

  it("remove uma tela do contrato ativo sem gerar DDL destrutivo nem apagar o mapa físico", () => {
    const created = editV2(original, "adicione a tela Fornecedores com Nome, CNPJ e Telefone");
    const removed = editV2(created.html, "remova a tela Fornecedores");
    const saved = data(removed.html);
    expect(saved.ent.some((entity) => entity.slug === "fornecedores")).toBe(false);
    expect(saved.tables["fornecedores"]).toBe(`${prefix}_fornecedores`);
    const ddl = [removed.schema?.statements.join("\n") ?? "", saved.software?.["data/schema.sql"] ?? ""].join("\n").toUpperCase();
    expect(ddl).not.toMatch(/\bDROP\s+(TABLE|COLUMN|CONSTRAINT)\b|\bTRUNCATE\b/);
    expect(JSON.parse(saved.software!["manifest.json"]!).modules.map((module: { id: string }) => module.id)).not.toContain("fornecedores");
  });

  it("publica módulos em frame isolado e mantém a sessão fora dele", () => {
    const saved = data(editV2(original, "adicione a tela Fornecedores com Nome, CNPJ e Telefone").html);
    const files = { ...saved.software! };
    const manifest = JSON.parse(files["manifest.json"]!);
    const ownerScreen = manifest.screens.find((screen: { module?: string }) => screen.module === "vendas");
    if (ownerScreen) ownerScreen.audience = "owner";
    files["manifest.json"] = JSON.stringify(manifest);
    const published = softwarePublishedDocument(files, (_source, path) =>
      path.endsWith("View.tsx") ? "module.exports = { View: function View(){ return null; } };" : "module.exports = { check: function(){ return []; } };",
    "00000000-0000-4000-8000-000000000001", "Gestor Comercial", { primary: "#22c55e", mode: "dark" });
    expect("errors" in published).toBe(false);
    if ("errors" in published) return;
    expect(published.html).toContain('sandbox="allow-scripts allow-forms"');
    expect(published.html).not.toContain("allow-same-origin");
    expect(published.html).toContain("/nx-react-runtime.js");
    expect(published.html).toContain("/api/public/app-auth");
    expect(published.html).toContain("Continuar com Google");
    expect(published.html).toContain("nx_s");
    expect(published.html).toContain("/api/public/app-records");
    expect(published.html).toContain('authorization:"Bearer "+token');
    const childStart = published.html.indexOf("var childDoc=") + "var childDoc=".length;
    const childEnd = published.html.indexOf(";\nfetch(\"/nx-react-runtime.js\"", childStart);
    const childDoc = JSON.parse(published.html.slice(childStart, childEnd));
    expect(childDoc).toContain("connect-src 'none'");
    expect(childDoc).toContain("--nx-primary:#22c55e");
    expect(childDoc).toContain("color-scheme:dark");
    expect(childDoc).not.toContain("nx-sess");
    expect(published.html).toContain('ownerOnly=["vendas"]');
    expect(published.html).toContain('kind:"session-role"');
    expect(published.html).toContain("blocked=true");
    expect(published.html).toContain("action!==\"list\"");
    expect(published.html).not.toContain("sample-secret-token");
  });
});
