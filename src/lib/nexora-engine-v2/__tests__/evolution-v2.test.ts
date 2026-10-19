import { describe, it, expect } from "vitest";
import { addModule, updateModule, removeModule, resolveModule, moduleTable } from "../modules";
import { createEventBus } from "../event-bus";
import { canSpend, reserve, settle, providerErrorMessage, advanceJob } from "../ai-gateway";

describe("módulos", () => {
  it("editar um módulo não altera os outros", () => {
    let m = addModule({ modules: {} }, "Loja", ["produtos"]);
    m = addModule(m, "Financeiro", ["lançamentos"]);
    const before = m.modules.loja;
    const n = updateModule(m, "financeiro", { label: "Finanças" });
    expect(n.modules.loja).toBe(before);
    expect(n.modules.financeiro.label).toBe("Finanças");
  });
  it("não duplica módulo", () => {
    const m = addModule({ modules: {} }, "CRM");
    expect(() => addModule(m, "crm")).toThrow();
  });
  it("resolve módulo pelo pedido e remove", () => {
    const m = addModule(addModule({ modules: {} }, "Loja"), "Agenda");
    expect(resolveModule(m, "mude a cor só na agenda")).toBe("agenda");
    expect(Object.keys(removeModule(m, "agenda").modules)).toEqual(["loja"]);
  });
  it("tabela isolada por projeto e módulo", () => {
    expect(moduleTable("Clínica X", "agenda", "consultas")).toBe("sx_v2clinica_x_agenda_consultas");
  });
});

describe("barramento", () => {
  it("falha de um ouvinte não bloqueia os demais", () => {
    const bus = createEventBus();
    let credits = 0;
    bus.on("payment_approved", () => { throw new Error("x"); });
    bus.on<{ add: number }>("payment_approved", (p) => { credits += p.add; });
    expect(bus.emit("payment_approved", { add: 50 })).toEqual({ delivered: 1, failed: 1 });
    expect(credits).toBe(50);
  });
});

describe("gateway de IA", () => {
  it("sem saldo bloqueia antes da chamada", () => {
    expect(canSpend({ balance: 5, reserved: 0 }, 10)).toBe(false);
    expect(() => reserve({ balance: 5, reserved: 0 }, 10)).toThrow("Saldo de créditos insuficiente.");
  });
  it("falha não debita, sucesso debita", () => {
    const r = reserve({ balance: 100, reserved: 0 }, 10);
    expect(settle(r, 10, false)).toEqual({ balance: 100, reserved: 0 });
    expect(settle(r, 10, true)).toEqual({ balance: 90, reserved: 0 });
  });
  it("402 informa sem créditos no provedor", () => {
    expect(providerErrorMessage(402)).toMatch(/Não há créditos disponíveis/);
    expect(providerErrorMessage(429)).toMatch(/Limite/);
  });
  it("fila só avança em ordem", () => {
    expect(advanceJob("pendente", "processando")).toBe("processando");
    expect(() => advanceJob("concluido", "processando")).toThrow();
  });
});
