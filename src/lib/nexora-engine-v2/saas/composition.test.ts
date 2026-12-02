import { describe, it, expect } from "vitest";
import { inferAnatomy, maskOf } from "./composition";
import { parseRequirements, type Entity, type Field } from "../structure";
const f = (name: string, type: Field["type"]): Field => ({ name, label: name, type, required: false });
const entity = (fields: Field[], view?: Entity["view"]): Entity => ({ slug: "registros", label: "Registros", singular: "Registro", fields, ...(view ? { view } : {}) });
describe("Etapa 1 · gramática contextual", () => {
  it("data e texto longo produzem cronologia sem trocar campos", () => {
    const en = entity([f("nome", "text"), f("data", "date"), f("anotação", "longtext")]);
    const original = structuredClone(en);
    expect(inferAnatomy(en).view).toBe("timeline");
    expect(en).toEqual(original);
  });
  it("mais de cinco campos descritivos produzem lista e ficha", () => {
    expect(inferAnatomy(entity(["nome", "cpf", "telefone", "email", "diagnóstico", "convênio"].map((n) => f(n, "text")))).view).toBe("master_detail");
  });
  it("etapas declaradas produzem quadro", () => {
    expect(inferAnatomy(entity([f("nome", "text"), { ...f("etapa", "status"), options: ["Enviado", "Aprovado", "Recusado"] }])).view).toBe("kanban");
  });
  it("campos predominantemente numéricos mantêm tabela analítica", () => {
    expect(inferAnatomy(entity([f("nome", "text"), f("valor", "money"), f("quantidade", "number")])).view).toBe("table");
  });
  it("escolha explícita prevalece sobre a dedução", () => {
    expect(inferAnatomy(entity([f("data", "date"), f("anotação", "longtext")], "cards")).view).toBe("cards");
  });
  it("cronologia sem data e quadro sem etapas não inventam campos", () => {
    expect(inferAnatomy(entity([f("nome", "text")], "timeline")).view).toBe("table");
    expect(inferAnatomy(entity([f("nome", "text")], "kanban")).view).toBe("table");
  });
  it("campo de etapa nomeado vence campo de opções anterior", () => {
    expect(inferAnatomy(entity([f("Título", "text"), { ...f("Resolução", "status"), options: ["1080p", "4K"] }, { ...f("Status", "status"), options: ["Rascunho", "Na Fila", "Concluído"] }])).status).toBe("Status");
  });
  it("máscaras só nos campos correspondentes", () => {
    expect(maskOf(f("CPF", "text"))).toBe("cpf");
    expect(maskOf(f("Telefone", "phone"))).toBe("phone");
    expect(maskOf(f("Valor", "money"))).toBe("money");
    expect(maskOf(f("Nome", "text"))).toBeNull();
  });
  it("nichos diferentes deduzem anatomias diferentes", () => {
    const req = parseRequirements("SaaS. Pacientes (nome, cpf, telefone, e-mail, nascimento, convênio). Prontuários (paciente, data, anotações). Negócios (cliente, etapa: Novo/Ganho/Perdido). Contas (descrição, valor, quantidade).");
    expect(req.entities.map((e) => inferAnatomy(e).view)).toEqual(["master_detail", "timeline", "kanban", "table"]);
  });
});