import { describe, it, expect } from "vitest";
import { extractBrandIdentity } from "./brand-identity";

describe("nome do app: palavra minúscula nunca vira marca", () => {
  it("'Mercado mensal' no meio da lista não batiza o app", () => {
    const r = extractBrandIdentity("Crie um app de gastos.\n- Mercado mensal (alimentação) R$ 800");
    expect(r.name).not.toMatch(/mensal/i);
  });
  it("'Aplicativo FinFlow' vence itens da lista", () => {
    expect(extractBrandIdentity("Aplicativo FinFlow para finanças.\n- Mercado mensal (alimentação) R$ 800").name).toBe("FinFlow");
  });
  it("'App NexoraFinance' é reconhecido", () => {
    expect(extractBrandIdentity("App NexoraFinance de finanças pessoais").name).toBe("NexoraFinance");
  });
  it("negócio com nome maiúsculo continua funcionando", () => {
    expect(extractBrandIdentity("Site para a barbearia Blackline Club").name).toBe("Blackline Club");
  });
});
