import { describe, it, expect } from "vitest";
import { runEngineV2 } from "../index";
import { applyTabsShell } from "../shell";
const P = `Aplicativo: Nexus Coworking & Executive Hub
- Destaques em laranja (#EA580C).
1. Aba "Espaços":
   * Salas de reunião privativas - R$ 90 / hora - TV 4K.
2. Aba "Cafeteria":
   * Café Espresso Especial - R$ 9,00
3. Aba "Planos":
   * Plano Nomad - R$ 380 / mês - 10 diárias.
4. Aba "Membro & Acesso":
   * Cartão digital de acesso com QR Code.`;
const AI = { css: ".x-t{color:#EA580C}", head: '<div class="x-h"><h2>{{brand}}</h2></div>', item: '<div class="x-i"><h3>{{name}}</h3><strong>{{price}}</strong><button data-act="go" class="x-b">{{label}}</button></div>', info: '<p class="x-n">{{text}}</p>' };
describe("abas desenhadas pela IA", () => {
  const r = runEngineV2({ prompt: P });
  if (!r.ok) throw new Error("motor falhou");
  it("IA redesenha cartões mantendo dados e ações reais", () => {
    const o = applyTabsShell(r.html, AI, [".c"]);
    expect(o.tpl).toBe(2); expect(o.html).not.toContain("x-hero\">");
    expect(o.html).toContain('class="x-i"');
    expect(o.html).toContain('data-act="reserve" data-item="Salas de reunião privativas"');
    expect(o.html).toContain('data-act="order"');
    expect(o.html).toContain('data-act="plan"');
    expect(o.html).toContain(">Assinar</button>");
    expect(o.html).toContain('<p class="x-n">Cartão digital de acesso com QR Code</p>');
    for (const t of ["Espaços", "Cafeteria", "Planos"]) expect(o.html).toContain(`>${t}</button>`);
    expect(o.html).not.toContain('data-act="go"');
  });
  it("cartão perigoso ou incompleto volta ao padrão", () => {
    const o = applyTabsShell(r.html, { css: "", head: "", item: '<div onclick="x()"><script>alert(1)</script>{{name}}</div>', info: "" }, []);
    expect(o.tpl).toBe(0);
    expect(o.html).not.toContain("alert(1)");
    expect(o.html).toContain('class="go" data-act="reserve"');
  });
});
