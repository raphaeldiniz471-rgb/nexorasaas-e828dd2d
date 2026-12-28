import { describe, it, expect } from "vitest";
import { renderAppV2 } from "../apps";
import { editV2, readData } from "../editor";
import { buildBriefing } from "../core/briefing";

const base = () => renderAppV2({ kind: "store", brand: "Urban Pulse", lead: "x", wa: "", prompt: "loja de calçados", cloud: { url: "https://x.supabase.co", key: "k", app: "a1", guest: true }, items: [
  { name: "Tênis Street Runner", price: "R$ 289,90", description: null, image: "https://img/a.jpg" },
] });

describe("Editor V2 — novas redações", () => {
  it("'agora a loja se chama Y' renomeia", () => {
    expect(editV2(base(), "Agora a loja se chama Passo Certo").renamedTo).toBe("Passo Certo");
  });
  it("'troca o título por Z' renomeia", () => {
    expect(editV2(base(), "Troca o título por Nova Marca").renamedTo).toBe("Nova Marca");
  });
  it("cor do banner é pontual", () => {
    const r = editV2(base(), "Deixe o banner azul");
    expect(r.html).toContain("/*banner*/.nx-shero{background:#3b82f6");
  });
  it("fundo preto vira regra no body", () => {
    expect(editV2(base(), "Coloque o fundo preto").html).toContain("/*fundo*/body{background:#0b0b0d");
  });
  it("pedido de pagamento sem chave abre o card", () => {
    const r = editV2(base(), "Quero integrar o pagamento agora com mercado pago");
    expect(r.card?.service).toBe("mercadopago");
    expect(readData(r.html)!.brand).toBe("Urban Pulse");
  });
});

describe("Briefing — nome da loja", () => {
  it("'Nome da loja: JL Store' extrai JL Store", () => {
    const b = buildBriefing("Crie uma loja de tapetes automotivos. Nome da loja: JL Store. 15 produtos.");
    expect(b.businessName).toBe("JL Store");
  });
});

import { editLane } from "../editor/route";
describe("Aplicativos compostos — destino da edição de desenho", () => {
  const doc = { html: '<body data-app="booking"><script id="nx-app-composition"></script>', versions: 1, application: true, active: true };
  it("desenho do app vai para o editor de estado, sem depender de nx-data", () => {
    expect(editLane({ ...doc, prompt: "Redesenhe o visual do aplicativo" })).toBe("state");
    expect(editLane({ ...doc, prompt: "Oculte a descrição do cartão" })).toBe("state");
  });
  it("outros pedidos e documentos sem composição continuam no caminho anterior", () => {
    expect(editLane({ ...doc, prompt: "Adicione um serviço de barba" })).toBe("code");
    expect(editLane({ ...doc, html: '<body data-app="booking">', prompt: "Redesenhe o visual" })).toBe("code");
    expect(editLane({ ...doc, active: false, prompt: "Redesenhe o visual" })).toBe("none");
  });
});
