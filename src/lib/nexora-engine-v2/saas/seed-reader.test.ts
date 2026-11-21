import { describe, expect, test } from "bun:test";
import { parseRequirements } from "../structure";
import { generateSaasSeeds } from "./seed";
const P = "SaaS OdontoSync com Pacientes (nome, email, telefone) e Orçamentos (paciente, valor, etapa: Enviado/Aprovado/Recusado)";
describe("leitor + exemplos", () => {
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
  test("exemplos sem títulos genéricos A/B", () => {
    const s = generateSaasSeeds(parseRequirements(P).entities);
    expect(JSON.stringify(s)).not.toMatch(/ [ABCD]"/);
    expect(new Set(s["orcamentos"]!.map((x) => x["etapa"])).size).toBe(3);
  });
});
test("cadastro único declarado é lido", () => {
  const r = parseRequirements("SaaS Helpix com Tíquetes (assunto, urgencia: Baixa/Média/Alta)");
  expect(r.entities.map((e) => e.label)).toEqual(["Tíquetes"]);
});
