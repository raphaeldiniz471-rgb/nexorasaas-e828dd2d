import { describe, it, expect } from "vitest";
import { runEngineV2 } from "../index";
import { detectAppKind } from "../apps";
import { actOf } from "../prompt-tabs";
const P = `Aplicativo: Nexus Coworking & Executive Hub
- Destaques em laranja (#EA580C).
1. Aba "Espaços":
   * Salas de reunião privativas - R$ 90 / hora - TV 4K.
   * Cabine acústica de podcast & call - R$ 70 / hora - estúdio.
2. Aba "Cafeteria":
   * Café Espresso Especial - R$ 9,00
3. Aba "Planos":
   * Plano Nomad - R$ 380 / mês - 10 diárias.
4. Aba "Membro & Acesso":
   * Cartão digital de acesso com QR Code.`;
describe("motor camaleão: abas soberanas", () => {
  it("podcast solto não vira mídia", () => expect(detectAppKind(P)).toBeNull());
  it("app de podcast explícito continua mídia", () => expect(detectAppKind("Aplicativo de podcast com episódios")).toBe("media"));
  it("4 abas declaradas e ações por item", () => {
    const r = runEngineV2({ prompt: P });
    expect(r.ok && r.stages).toContain("app:tabs");
    if (!r.ok) return;
    for (const t of ["Espaços", "Cafeteria", "Planos", "Membro &#38; Acesso"]) expect(r.html).toContain(`>${t}</button>`);
    expect(r.html).toContain('data-act="reserve"');
    expect(r.html).toContain('data-act="order"');
    expect(r.html).toContain('data-act="plan"');
  });
  it("ação deduzida do item", () => {
    expect(actOf("Espaços", "Sala - R$ 90 / hora")).toBe("reserve");
    expect(actOf("Cafeteria", "Café - R$ 9,00")).toBe("order");
    expect(actOf("Planos", "Nomad - R$ 380 / mês")).toBe("plan");
  });
});

import { extractDeclaredTabs as _xt, actOf as _ao } from "../prompt-tabs";
describe("abas em lista após 'Abas:' e produto em app de serviço", () => {
  it("lê 'Abas:' sozinho seguido de 'Nome:' e itens", () => {
    const t = _xt("App pet shop\nAbas:\nServiços:\n- Banho R$ 45\nProdutos:\n- Ração 15kg R$ 189\nHistórico\nPerfil");
    expect(t.map((x) => x.title)).toEqual(["Serviços", "Produtos", "Histórico", "Perfil"]);
  });
  it("produto vira compra mesmo em pet shop", () => {
    expect(_ao("Produtos", "Ração premium R$ 189", "pet shop banho e tosa")).toBe("order");
    expect(_ao("Serviços", "Banho R$ 45", "pet shop banho e tosa")).toBe("reserve");
  });
});
