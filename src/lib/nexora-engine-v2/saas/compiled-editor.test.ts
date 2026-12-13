import { describe, it, expect } from "vitest";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan } from "./semantic-contract";
import { compileSemanticApp } from "./visual-compiler";
import { editV2 } from "../editor";
import { SAAS_RUNTIME } from "./runtime";
import { contextualCopy } from "./presentation";
import { validateCommercialCopy } from "./presentation-ai";
import { auditCompiledApp } from "./visual-compiler";
import { JSDOM } from "jsdom";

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
    expect(r.missing[0]).toContain("cor principal");
  });
});

 it("edição preserva marcação da API e ajustes não relacionados", () => {
   const marked = html.replace("</head>", '<meta name="nx-app" content="projeto" data-api="https://api.test"><style id="ajuste-do-dono">.x{display:grid}</style></head>');
   const r = editV2(marked, "mude o nome para Vida Plena");
   expect(r.html).toContain('<meta name="nx-app" content="projeto" data-api="https://api.test">');
   expect(r.html).toContain('<style id="ajuste-do-dono">.x{display:grid}</style>');
   expect(data(r.html).ent).toEqual(data(html).ent);
 });

describe("persistência da vitrine nas edições", () => {
  const source = prompt + "\nHeadline: Cuide de cada atendimento\nDescrição da apresentação: A rotina da sua clínica em um só lugar.\nApresentação: operacional";
  const plan = nativeSemanticPlan(req, source);
  const copy = { ...contextualCopy(source, req, plan.semantic.screens), headline: "Cada atendimento merece atenção", mark: "merece atenção", lead: "Organize seus pacientes com clareza.", direction: "catalogue" as const };
  const create = () => {
    const compiled = compileSemanticApp({ brand: "Clínica Horizonte", prompt: source, plan, commercialCopy: copy });
    if (!compiled || !validateCommercialCopy(copy, source, req, plan.semantic.screens)) throw new Error("Fixture comercial inválida");
    return compiled;
  };
  const doc = (h: string) => new JSDOM(h).window.document;

  it("salva copy validada e direção do dono, sem guardar o pedido completo", () => {
    const compiled = compileSemanticApp({ brand: "Clínica Horizonte", prompt: source + "\nInformação privada fora da vitrine: NÃO_COPIAR", plan, commercialCopy: copy });
    if (!compiled) throw new Error("Compilação recusada");
    expect(data(compiled).commercialCopy).toEqual(copy);
    expect(data(compiled).presentation.direction).toBe("operational");
    expect(JSON.stringify(data(compiled).presentation)).not.toContain("NÃO_COPIAR");
  });

  it("cor, tema e nome preservam a apresentação salva", () => {
    const before = create();
    const changed = editV2(before, "mude o nome para Vida Plena; deixe o tema escuro e a cor principal #dc2626");
    expect(changed.changes.length).toBeGreaterThan(0);
    expect(data(changed.html).commercialCopy).toEqual(data(before).commercialCopy);
    expect(data(changed.html).presentation).toEqual(data(before).presentation);
    expect(changed.html).toContain(SAAS_RUNTIME);
  });

  it("campo novo mantém a copy, direção explícita, textos do dono, tabelas e API", () => {
    const before = create().replace("</head>", '<meta name="nx-app" content="projeto"><style id="ajuste-do-dono">.x{display:grid}</style></head>');
    const changed = editV2(before, "adicione o campo Documento em Pacientes");
    expect(changed.changes.length).toBeGreaterThan(0);
    expect(data(changed.html).commercialCopy).toEqual(copy);
    expect(data(changed.html).presentation.direction).toBe("operational");
    expect(doc(changed.html).querySelector(".nx-commercial .nx-hero h2")?.textContent).toBe("Cuide de cada atendimento");
    expect(doc(changed.html).querySelector(".nx-commercial .nx-lead")?.textContent).toBe("A rotina da sua clínica em um só lugar.");
    expect(data(changed.html).tables).toEqual(data(before).tables);
    expect(data(changed.html).key).toBe(data(before).key);
    expect(changed.html).toContain('<meta name="nx-app" content="projeto">');
    expect(changed.html).toContain('<style id="ajuste-do-dono">.x{display:grid}</style>');
    expect(doc(changed.html).querySelector("#nx-runtime")?.textContent).toBe(SAAS_RUNTIME);
  });

  it("texto alterado pelo dono vence a copy e continua após outra edição", () => {
    const first = editV2(create(), "mude o slogan da apresentação para Atendimento com cuidado e clareza");
    expect(first.changes.length).toBeGreaterThan(0);
    const second = editV2(first.html, "adicione o campo Documento em Pacientes");
    expect(second.changes.length).toBeGreaterThan(0);
    expect(doc(second.html).querySelector(".nx-commercial .nx-lead")?.textContent).toBe("Atendimento com cuidado e clareza");
    expect(doc(second.html).querySelector('meta[name="description"]')?.getAttribute("content")).toBe("Atendimento com cuidado e clareza");
    expect(data(second.html).commercialCopy).toEqual(copy);
  });

  it("versão sem metadados novos ainda permite edição sem relaxar a auditoria", () => {
    const legacy = create().replace(/(<script type="application\/json" id="nx-data">)([\s\S]*?)(<\/script>)/, (_m, a, raw, b) => {
      const saved = JSON.parse(raw); delete saved.commercialCopy; delete saved.presentation;
      return a + JSON.stringify(saved) + b;
    });
    const changed = editV2(legacy, "adicione o campo Documento em Pacientes");
    expect(changed.changes.length).toBeGreaterThan(0);
    expect(data(changed.html).tables).toEqual(data(legacy).tables);
    expect(auditCompiledApp(changed.html, { semantic: data(changed.html).semantic, requirements: { ...req, entities: data(changed.html).ent } }, source)).toEqual([]);
    const corrupt = legacy.replace(SAAS_RUNTIME, SAAS_RUNTIME + "\nalert('alterado')");
    expect(editV2(corrupt, "mude o nome para Vida Plena").changes).toEqual([]);
  });

  it("copy inválida nunca entra nos metadados persistidos", () => {
    const compiled = compileSemanticApp({ brand: "Clínica Horizonte", prompt: source, plan, commercialCopy: { ...copy, headline: "Aumente sua receita em 30%" } });
    if (!compiled) throw new Error("Compilação recusada");
    expect(data(compiled)).not.toHaveProperty("commercialCopy");
    expect(compiled).not.toContain("Aumente sua receita em 30%");
  });
});
