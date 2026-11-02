import { describe, it, expect } from "vitest";
import { extractDeclaredTabs, pickHeaderBrand } from "../prompt-tabs";
import { applyPromptRead } from "../prompt-read";
const P = `Crie o aplicativo mobile para a "Barbearia Don Corleone - Barbearia Tradicional & Lounge".
Identidade visual e tema:
- Cores: Fundo preto (#121212) e dourado (#D97706).
Aba 1: Início
- Endereço físico: Rua Oscar Freire, 1420 - Jardins, São Paulo - SP.
- Botão de contato rápido: WhatsApp (11) 98765-4321.
Aba 2: Serviços & Valores
- Sobrancelha na Navalha: R$ 25,00 (Design e alinhamento limpo).
Aba 3: Barbeiros
- Lucas Toledo: Especialista em freestyle (5 anos de experiência).
Aba 4: Horários & Localização
- Mapa e orientações: Estacionamento conveniado no número 1400.
- Botão direto: "Agendar Horário pelo WhatsApp" com o número (11) 98765-4321.
Regras obrigatórias:
- Não criar loja virtual, carrinho de compras nem e-commerce.`;
describe("barbearia: conteúdo das abas blindado", () => {
  it("nome entre aspas vira a marca", () => expect(pickHeaderBrand(P)).toBe("Barbearia Don Corleone"));
  it("IA não apaga linhas de dentro das abas", () => {
    const r = applyPromptRead(P, { kind: "booking", instructionLines: ["Mapa e orientações: Estacionamento conveniado no número 1400.", "Botão de contato rápido: WhatsApp (11) 98765-4321.", "Não criar loja virtual, carrinho de compras nem e-commerce."] });
    expect(r.prompt).toContain("Estacionamento conveniado");
    expect(r.prompt).toContain("WhatsApp (11) 98765-4321");
    expect(r.prompt).not.toContain("Não criar loja virtual");
  });
  it("serviço com 'Design' fica e regras não entram na aba 4", () => {
    const t = extractDeclaredTabs(P);
    expect(t.map((x) => x.title)).toEqual(["Início", "Serviços & Valores", "Barbeiros", "Horários & Localização"]);
    expect(t[1].lines.join()).toContain("Sobrancelha na Navalha");
    expect(t[3].lines.join()).not.toMatch(/Regras|loja virtual/);
    expect(t[3].lines.length).toBe(2);
  });
});
