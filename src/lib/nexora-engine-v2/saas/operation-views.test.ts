import { describe, expect, it } from "vitest";
import { parseRequirements, type Entity } from "../structure";
import { runEngineV2 } from "../index";
import { inferAnatomy } from "./composition";
import { SAAS_RUNTIME } from "./runtime";

const entity = (label: string, fields: Entity["fields"], view?: Entity["view"]): Entity => ({ slug: label.toLowerCase(), label, singular: label, fields, ...(view ? { view } : {}) });
const F = (name: string, type: Entity["fields"][number]["type"]) => ({ name, label: name, type, required: false });
const PROMPT = `Crie um SaaS chamado ClinicaBalcão para uma clínica com loja.
Pacientes (Nome, Telefone)
Consultas (Paciente, Data e hora, Motivo, Status: Agendada, Confirmada, Realizada)
Produtos (Nome, Preço, Estoque)
Vendas (Produto, Quantidade, Total)
Consultas vinculadas ao paciente. Vendas vinculadas ao produto.
Telas: Painel, Pacientes, Agenda, PDV, Produtos`;

describe("Bloco 3 parte 2: agenda em calendário e balcão de venda", () => {
  it("registro de agendamento com data abre em calendário; sem data volta para lista", () => {
    expect(inferAnatomy(entity("Consultas", [F("paciente", "text"), F("data", "datetime")])).view).toBe("calendar");
    expect(inferAnatomy(entity("Consultas", [F("paciente", "text"), F("motivo", "text")])).view).toBe("table");
    expect(inferAnatomy(entity("Tarefas", [F("titulo", "text"), F("motivo", "text")], "calendar")).view).toBe("table");
  });
  it("nome parecido não vira agenda e o formato pedido pelo dono prevalece", () => {
    expect(inferAnatomy(entity("Plantas", [F("nome", "text"), F("plantio", "date")])).view).not.toBe("calendar");
    expect(inferAnatomy(entity("Consultas", [F("paciente", "text"), F("data", "datetime")], "table")).view).toBe("table");
  });
  it("PDV pedido no prompt vale só para o cadastro de venda", () => {
    const views = Object.fromEntries(parseRequirements(PROMPT).entities.map((e) => [e.label, e.view]));
    expect(views["Vendas"]).toBe("pos");
    expect(views["Produtos"]).toBeUndefined();
    expect(views["Pacientes"]).toBeUndefined();
    expect(parseRequirements(PROMPT.replace("PDV, ", "")).entities.find((e) => e.label === "Vendas")?.view).toBeUndefined();
  });
  it("telas Agenda e PDV do dono ficam sobre os cadastros reais, uma área de operação cada", () => {
    const r = runEngineV2({ prompt: PROMPT, projectName: "ClinicaBalcão" });
    expect(r.ok).toBe(true);
    const html = r.ok ? r.html : "";
    expect(html.match(/data-nx-op="calendar"/g)?.length).toBe(1);
    expect(html.match(/data-nx-op="counter"/g)?.length).toBe(1);
    expect(html).toContain('["ent_consultas","Agenda"]');
    expect(html).toContain('["ent_vendas","PDV"]');
    expect(html).toContain(SAAS_RUNTIME);
  });
  it("PDV pedido vale para o cadastro de venda com complemento, nunca para compras", () => {
    const view = (label: string) => parseRequirements(`SaaS com PDV. Produtos (Nome, Preço). ${label} (Produto, Quantidade, Total).`).entities.find((e) => e.label.toLowerCase() === label.toLowerCase())?.view;
    expect(view("Vendas de Produtos")).toBe("pos");
    expect(view("Pedidos de Compra")).toBeUndefined();
  });
});
