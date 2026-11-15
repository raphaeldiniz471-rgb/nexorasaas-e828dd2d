import { describe, it, expect } from "vitest";
import { opsPanel } from "./prompt-tabs";
const tabs = [{ title: "Serviços", lines: ["Corte masculino - R$ 45,00"] }] as never;
describe("abas sem conteúdo viram ferramenta", () => {
  it("Agenda vira agendamento com o serviço do prompt", () => { const h = opsPanel("Agenda", tabs, "WhatsApp (11) 98888-7777", "B"); expect(h).toContain("Confirmar agendamento"); expect(h).toContain("Corte masculino"); expect(h).toContain("wa.me/5511988887777"); });
  it("Socorro vira botão com localização", () => { expect(opsPanel("Socorro", tabs, "", "B")).toContain("Pedir socorro agora"); });
  it("nunca 'em breve'", () => { expect(opsPanel("Dúvidas", tabs, "", "B")).not.toMatch(/em breve/i); });
});
