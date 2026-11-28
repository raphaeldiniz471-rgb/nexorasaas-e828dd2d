import { describe, expect, test } from "bun:test";
import { parseRequirements } from "../structure";
const P = "SaaS OdontoSync com Pacientes (nome, email, telefone) e Orçamentos (paciente, valor, etapa: Enviado/Aprovado/Recusado)";
describe("leitor de cadastros", () => {
  test("lê as duas entidades com nome limpo", () => {
    expect(parseRequirements(P).entities.map((e) => e.label)).toEqual(["Pacientes", "Orçamentos"]);
  });
  test("campo 'etapa: A/B/C' vira etapa com opções e kanban", () => {
    const o = parseRequirements(P).entities[1]!;
    const f = o.fields.find((x) => x.name === "etapa")!;
    expect(f.type).toBe("status");
    expect(f.options).toEqual(["Enviado", "Aprovado", "Recusado"]);
    expect(o.view).toBe("kanban");
  });
});
test("cadastro único declarado é lido", () => {
  const r = parseRequirements("SaaS Helpix com Tíquetes (assunto, urgencia: Baixa/Média/Alta)");
  expect(r.entities.map((e) => e.label)).toEqual(["Tíquetes"]);
});
