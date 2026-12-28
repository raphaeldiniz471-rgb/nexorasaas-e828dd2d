import { describe, it, expect } from "vitest";
import { extractDeclaredTabs, actOf, actLabel, WA, openingHours } from "../prompt-tabs";
import { isAppIntent } from "../app-modular";

const P = `Crie um aplicativo para a Barbearia Dom João.\nWhatsApp: 21997002538\n\nAbas:\n- Serviços\n- Produtos\n- Agendar\n- Histórico\n\nServiços:\n- Corte - R$ 45,00\n\nProdutos:\n- Pomada Modeladora - R$ 38,00\n\nDe terça a sábado, das 09h às 20h.`;

describe("9 correções universais", () => {
  it("abas sem itens (Agendar/Histórico) não somem", () => expect(extractDeclaredTabs(P).map((t) => t.title)).toEqual(["Serviços", "Produtos", "Agendar", "Histórico"]));
  it("alinhamento de barba agenda; de rodas solicita", () => {
    const l = "Barba - R$ 40 (óleo e alinhamento)";
    expect(actLabel(actOf("Serviços", l, P), "Serviços", l, P)).toBe("Agendar");
    expect(actLabel("reserve", "Serviços", "Alinhamento de rodas - R$ 80", "")).toBe("Solicitar");
  });
  it("zap/wpp/número são capturados", () => { for (const t of ["meu zap 21997002538", "wpp (21) 99700-2538", "meu número é 21997002538"]) expect(WA(t)).toBe("5521997002538"); });
  it("horário e dias vêm do prompt", () => expect(openingHours(P)).toEqual({ from: 9, to: 20, days: [2, 3, 4, 5, 6] }));
  it("sistema com telas é app; site continua site", () => {
    expect(isAppIntent("Monte um sistema para gerenciar finanças")).toBe(true);
    expect(isAppIntent("Crie um site para minha plataforma de cursos")).toBe(false);
  });
});
