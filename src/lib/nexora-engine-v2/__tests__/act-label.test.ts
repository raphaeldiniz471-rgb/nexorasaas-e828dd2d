import { describe, it, expect } from "vitest";
import { actOf, actLabel, tabPhotoSubjects } from "../prompt-tabs";
const B = "App da barbearia Navalha de Ouro";
const R = "App da borracharia Roda Firme 24h";
describe("botões por contexto", () => {
  it("barbearia agenda", () => { const a = actOf("Serviços", "Corte - R$ 45", B); expect(a).toBe("reserve"); expect(actLabel(a, "Serviços", "Corte - R$ 45", B)).toBe("Agendar"); });
  it("borracharia solicita", () => { const a = actOf("Serviços", "Conserto de pneu - R$ 30", R); expect(actLabel(a, "Serviços", "Conserto de pneu - R$ 30", R)).toBe("Solicitar"); });
  it("plano assina", () => expect(actLabel(actOf("Planos", "Nomad - R$ 380 / mês", B), "Planos", "", B)).toBe("Assinar"));
  it("sala reserva", () => expect(actLabel(actOf("Espaços", "Sala - R$ 90 / hora"), "Espaços", "Sala - R$ 90 / hora")).toBe("Reservar"));
  it("café pede", () => expect(actLabel(actOf("Cafeteria", "Café - R$ 9"), "Cafeteria", "Café - R$ 9", "cafeteria")).toBe("Pedir"));
});
it("fotos: até 20 sem cortar serviços", () => {
  const p = "Aba Serviços\n" + Array.from({ length: 15 }, (_, i) => `- Serviço ${i + 1} - R$ ${10 + i}`).join("\n");
  expect(tabPhotoSubjects(p).items.length).toBe(15);
});
