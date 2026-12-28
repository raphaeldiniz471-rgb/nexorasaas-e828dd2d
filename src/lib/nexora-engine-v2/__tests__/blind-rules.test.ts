import { describe, it, expect } from "vitest";
import { hasSovereignTabs } from "../prompt-tabs";
import { isBookingPrompt } from "../booking";
import { isModularAppPrompt } from "../app-modular";

describe("sem regras cegas", () => {
  it("hidratação no catálogo não anula abas declaradas", () => {
    expect(hasSovereignTabs("App da Barbearia X\nAbas: Início, Serviços, Barbeiros\nServiços:\nCombo (Corte + Hidratação) R$ 90")).toBe(true);
  });
  it("agendar pelo WhatsApp e horário de funcionamento não viram agenda", () => {
    expect(isBookingPrompt("Aplicativo da barbearia Don. Horários: das 9h às 19h. Agendar pelo WhatsApp.")).toBe(false);
  });
  it("pedido real de agendamento continua sendo agenda", () => {
    expect(isBookingPrompt("Aplicativo da barbearia Don com agendamento de horários")).toBe(true);
  });
  it("serviço com preço não transforma app em rotina", () => {
    expect(isModularAppPrompt("Aplicativo do Pet Feliz\nBanho e cuidados R$ 50\nSessões de tosa R$ 40")).toBe(false);
  });
});
