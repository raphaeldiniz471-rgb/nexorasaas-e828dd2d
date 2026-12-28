import { describe, it, expect } from "vitest";
import { extractDeclaredTabs, hasSovereignTabs } from "../prompt-tabs";
import { isModularAppPrompt } from "../app-modular";
const P = "Aplicativo mobile do Hospital São Lucas.\nAba Farmácia: remédios\nDipirona - R$ 12,90\nAba Apresentação: história\nAba Planos\nPlano Premium - R$ 249,90\nAba Perfil: login";
describe("soberania das abas do prompt", () => {
  it("cria exatamente as abas pedidas", () => expect(extractDeclaredTabs(P).map((t) => t.title)).toEqual(["Farmácia", "Apresentação", "Planos", "Perfil"]));
  it("não cai no molde de rotina", () => { expect(hasSovereignTabs(P)).toBe(true); expect(isModularAppPrompt(P)).toBe(false); });
  it("app de rotina pedido continua rotina", () => expect(hasSovereignTabs("App de treino e hábitos. Aba Hoje. Aba Evolução")).toBe(false));
});
