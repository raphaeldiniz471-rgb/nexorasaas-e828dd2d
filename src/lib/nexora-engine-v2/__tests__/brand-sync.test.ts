import { describe, it, expect } from "vitest";
import { runEngineV2 } from "../index";
import { opsPanel } from "../prompt-tabs";
const title = (p: string) => (runEngineV2({ prompt: p }) as { html: string }).html.match(/<title>([^<]*)/)?.[1];
describe("nome e agenda na nuvem", () => {
  it("'aplicativo para X' usa o nome", () => expect(title("Aplicativo para Barbearia Machado Real. Temos Corte R$ 40.")).toBe("Barbearia Machado Real"));
  it("'app pro X com abas' corta no 'com'", () => expect(title("Crie um app pro Studio Ritmo com abas Planos, Aulas. Mensal R$ 120/mês.")).toBe("Studio Ritmo"));
  it("'Abas:' não vira nome", () => expect(title("Aplicativo mobile da loja Doce Grão. Abas: Catálogo, Pedidos, Conta. Bolo R$ 18,00.")).toBe("Doce Grão"));
  it("agenda envia para a nuvem e pede WhatsApp", () => {
    const h = opsPanel("Agendamentos", [{ title: "Serviços", lines: ["Corte - R$ 40,00"] }], "barbearia", "X");
    expect(h).toContain("/api/public/app-bookings");
    expect(h).toContain('name="t"');
  });
});
