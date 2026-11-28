import { describe, it, expect } from "vitest";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan } from "./semantic-contract";
import { compileSemanticApp } from "./visual-compiler";
import { editV2 } from "../editor";
import { SAAS_RUNTIME } from "./runtime";

const prompt = "Clínica Horizonte. Pacientes (Nome, E-mail, Telefone).";
const req = { ...parseRequirements(prompt), tables: { pacientes: "sx_v2abc_pacientes" } };
const html = compileSemanticApp({ brand: "Clínica Horizonte", prompt, plan: nativeSemanticPlan(req) })!;
const data = (h: string) => JSON.parse(/id="nx-data">([\s\S]*?)<\/script>/.exec(h)![1]!);

describe("edição pelo chat do SaaS compilado (etapa 5)", () => {
  it("renomear recompila o app inteiro sem mudar a chave dos dados nem as tabelas", () => {
    const r = editV2(html, "mude o nome do sistema para Vida Plena");
    expect(r.renamedTo).toBe("Vida Plena");
    expect(r.html).toContain("<title>Vida Plena</title>");
    expect(r.html).not.toContain("Clínica Horizonte</span>");
    const d = data(r.html);
    expect(d.key).toBe("clinica-horizonte");
    expect(d.tables).toEqual({ pacientes: "sx_v2abc_pacientes" });
    expect(r.html).toContain(SAAS_RUNTIME);
  });

  it("tema e cor ficam salvos para as próximas edições", () => {
    const r = editV2(html, "deixe o tema escuro e a cor principal #dc2626");
    expect(data(r.html).tokens).toMatchObject({ mode: "dark", primary: "#dc2626" });
    const again = editV2(r.html, "mude o nome para Vida Plena");
    expect(data(again.html).tokens).toMatchObject({ mode: "dark", primary: "#dc2626" });
  });

  it("pedido fora do alcance responde o que dá para ajustar, sem mexer no app", () => {
    const r = editV2(html, "adicione um botão de exportar");
    expect(r.html).toBe(html);
    expect(r.missing[0]).toContain("nome, a cor principal e o tema");
  });
});
