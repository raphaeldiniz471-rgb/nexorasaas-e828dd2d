import { it, expect } from "vitest";
import { isApplicationPrompt } from "../app-blueprint";
import { detectAppKind } from "../apps";
it("app de nutrição com cardápio não vira delivery", () => {
  const p = 'Crie o aplicativo "NutriTrack Elite". Abas: Painel, Cardápio, Jejum & Água, Perfil. Calorias e macros do dia.';
  expect(isApplicationPrompt(p)).toBe(false);
  expect(detectAppKind(p)).not.toBe("store");
});
it("app de receitas com restaurante citado não vira delivery", () => {
  expect(isApplicationPrompt("App de receitas com dicas de restaurante")).toBe(false);
});
it("restaurante com preço e pedido continua delivery", () => {
  expect(isApplicationPrompt("App da pizzaria Bella: Calabresa R$ 40, taxa de entrega R$ 5")).toBe(true);
});
