import { describe, expect, it } from "vitest";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan, validateSemantic } from "./semantic-contract";
import { planningHold, planningWarnings } from "./business-contract";
import { withNativeBusiness } from "./native-business";
import { auditCompiledApp, compileSemanticApp } from "./visual-compiler";
import { screenFormat } from "./native-screens";

const read = (p: string) => withNativeBusiness(nativeSemanticPlan(parseRequirements(p), p), p);
const zonesOf = (plan: ReturnType<typeof read>, label: string) => plan.semantic.screens.find((s) => s.label === label)?.composition?.zones.map((z) => z.content).filter((c) => c !== "container");
const build = (p: string) => { const plan = read(p); expect(validateSemantic(plan.semantic, plan.requirements, p)).toEqual([]); expect(planningHold(plan.semantic)).toBeNull(); const html = compileSemanticApp({ brand: "Teste", prompt: p, plan }) ?? ""; expect(html).not.toBe(""); expect(auditCompiledApp(html, plan, p)).toEqual([]); return { plan, html }; };

describe("Bloco 3: telas do leitor nativo", () => {
  it("usa os nomes exatos das telas do dono, com o formato que cada nome pede", () => {
    const p = "SaaS Cinematix Studio.\nProjetos de Vídeo (Título, Formato: 16:9, 9:16, Status: Rascunho, Na Fila, Concluído).\nTelas: Estúdio de Criação, Fila de Render, Galeria de Vídeos e Login";
    const { plan, html } = build(p);
    expect(zonesOf(plan, "Estúdio de Criação")).toEqual(["controls", "stage"]);
    expect(zonesOf(plan, "Fila de Render")).toEqual(["queue"]);
    expect(zonesOf(plan, "Galeria de Vídeos")).toEqual(["gallery"]);
    for (const name of ["Estúdio de Criação", "Fila de Render", "Galeria de Vídeos"]) expect(html).toContain(name);
    expect(plan.semantic.screens.some((s) => s.label.toLowerCase() === "projetos de vídeo")).toBe(false);
    expect(plan.requirements.entities.map((e) => e.label)).toEqual(["Projetos de vídeo"]); // "Projetos" dentro do nome não vira segundo cadastro
    expect(planningWarnings(plan.semantic)).toEqual([]);
    const e = plan.requirements.entities[0];
    expect(e?.singular).toBe("Projeto de vídeo");
    expect(e?.fields.map((f) => [f.label, f.options ?? null])).toEqual([["Título", null], ["Formato", ["16:9", "9:16"]], ["Status", ["Rascunho", "Na Fila", "Concluído"]]]);
  });
  it("liga cada nome ao cadastro que ele cita, em outro nicho", () => {
    const p = "SaaS de clínica.\nPacientes (Nome, Telefone).\nConsultas (Paciente, Data, Status: Agendada, Confirmada, Realizada).\nTelas: Meus Pacientes, Agenda de Consultas, Fila de Consultas";
    const { plan } = build(p);
    const by = (label: string) => plan.semantic.screens.find((s) => s.label === label)?.entity;
    expect(by("Meus Pacientes")).toBe("pacientes");
    expect(by("Agenda de Consultas")).toBe(by("Fila de Consultas"));
    expect(zonesOf(plan, "Fila de Consultas")).toEqual(["queue"]);
  });
  it("fila sem etapas reais vira lista; tela sem cadastro identificável vira aviso, não tela falsa", () => {
    const p = "SaaS de estoque.\nProdutos (Nome, Preço).\nFornecedores (Nome, Telefone).\nTelas: Fila de Produtos, Central Mágica";
    const { plan } = build(p);
    expect(zonesOf(plan, "Fila de Produtos")).not.toContain("queue");
    expect(plan.semantic.screens.some((s) => s.label === "Central Mágica")).toBe(false);
    expect(planningWarnings(plan.semantic).join(" ")).toContain("Central Mágica");
  });
  it("sem lista de telas: cadastro criativo ganha estúdio e galeria; cadastro comum continua lista", () => {
    const { plan } = build("SaaS para criar vídeos.\nVídeos (Título, Formato: 16:9, 9:16, Status: Rascunho, Renderizando, Pronto).\nClientes (Nome, Telefone).");
    expect(zonesOf(plan, "Vídeos")).toEqual(["controls", "stage"]);
    expect(zonesOf(plan, "Galeria · Vídeos")).toEqual(["gallery"]);
    expect(zonesOf(plan, "Clientes")).toEqual(["records"]);
  });
  it("lê o formato pelo nome, sem depender de nicho", () => {
    expect([screenFormat("Funil de Vendas"), screenFormat("Acervo"), screenFormat("Editor de Posts"), screenFormat("Clientes")]).toEqual(["queue", "gallery", "studio", "records"]);
  });
});
