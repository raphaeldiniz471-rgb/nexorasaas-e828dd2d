import { describe, expect, it } from "vitest";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan, validateSemantic } from "./semantic-contract";
import { planningHold } from "./business-contract";
import { withNativeBusiness } from "./native-business";

const read = (p: string) => withNativeBusiness(nativeSemanticPlan(parseRequirements(p), p), p);

describe("Bloco 1: leitor nativo de negócio sem IA", () => {
  it("cobre o pedido inteiro com evidência literal e passa na mesma trava zero-trust", () => {
    const p = "SaaS de oficina com Ordens de serviço (Cliente, Veículo, Valor, Status: Aberta, Em andamento, Entregue) e Clientes (Nome, Telefone).";
    const plan = read(p);
    expect(validateSemantic(plan.semantic, plan.requirements, p)).toEqual([]);
    expect(planningHold(plan.semantic)).toBeNull();
    for (const r of plan.semantic.business?.requirements ?? []) expect(p.includes(r.evidence)).toBe(true);
  });
  it("liga a entidade filha ao pai pelo campo que cita o nome dele", () => {
    const plan = read("SaaS com Pacientes (Nome, Telefone) e Consultas (Paciente, Data, Status: Agendada, Realizada).");
    expect(plan.semantic.business?.relations.map((r) => [r.from.entity, r.from.field, r.to])).toEqual([["Consultas", "Paciente", "Pacientes"]]);
  });
  it("não inventa alertas, limiares nem checklists", () => {
    const b = read("SaaS com Clientes (Nome, Telefone). Avise quando o valor passar de 500.").semantic.business;
    expect(b?.rules).toEqual([]); expect(b?.checklists).toEqual([]);
  });
  it("envio automático não instalado é declarado como não suportado, nunca como entregue", () => {
    const p = "SaaS com Pacientes (Nome, Telefone). Envie lembrete por WhatsApp todo dia.";
    expect(planningHold(read(p).semantic)).toMatchObject({ kind: "unsupported" });
  });
});
