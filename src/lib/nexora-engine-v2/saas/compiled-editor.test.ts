import { describe, it, expect } from "vitest";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan } from "./semantic-contract";
import { compileSemanticApp } from "./visual-compiler";
import { editV2 } from "../editor";
import { SAAS_RUNTIME } from "./runtime";

const prompt = "Clínica Horizonte. Pacientes (Nome, E-mail, Telefone).";
const req = { ...parseRequirements(prompt), tables: { pacientes: "sx_v2abc_pacientes" } };
const compiled = compileSemanticApp({ brand: "Clínica Horizonte", prompt, plan: nativeSemanticPlan(req) });
if (!compiled) throw new Error("App inválido");
const html = compiled;
const data = (h: string) => {
  const raw = /id="nx-data">([\s\S]*?)<\/script>/.exec(h)?.[1];
  if (!raw) throw new Error("Dados ausentes");
  return JSON.parse(raw);
};

describe("edição pelo chat do SaaS compilado (etapa 5)", () => {
  it("renomear atualiza a marca sem mudar a chave dos dados nem as tabelas", () => {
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

 it("edição preserva marcação da API e ajustes não relacionados", () => {
   const marked = html.replace("</head>", '<meta name="nx-app" content="projeto" data-api="https://api.test"><style id="ajuste-do-dono">.x{display:grid}</style></head>');
   const r = editV2(marked, "mude o nome para Vida Plena");
   expect(r.html).toContain('<meta name="nx-app" content="projeto" data-api="https://api.test">');
   expect(r.html).toContain('<style id="ajuste-do-dono">.x{display:grid}</style>');
   expect(data(r.html).ent).toEqual(data(html).ent);
 });
