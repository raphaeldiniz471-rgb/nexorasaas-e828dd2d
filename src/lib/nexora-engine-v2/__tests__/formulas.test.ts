import { parseRequirements, compileEntitySchema } from "../structure";
import { renderAppV2 } from "../apps";
import { test, expect } from "vitest";
import { JSDOM } from "jsdom";
const P = "Sistema com cadastro de obras (titulo, valor, quantidade). Total = valor * quantidade";
test("fórmula vira campo calculado seguro", () => {
  const e = parseRequirements(P).entities[0];
  const t = e.fields.find((f) => f.type === "calc")!;
  expect(t.name).toBe("total");
  expect(Function("o", "return " + t.expr)({ valor: 10, quantidade: 3 })).toBe(30);
  expect(parseRequirements("cadastro de obras (valor, quantidade). X = alert(1)").entities[0].fields.some((f) => f.type === "calc")).toBe(false);
});
test("SQL cria tabela própria com coluna calculada", () => {
  const sql = compileEntitySchema("v2abc", parseRequirements(P).entities);
  expect(sql).toContain("public.sx_v2abc_obras");
  expect(sql).toContain("total numeric(18,4)");
  expect(sql).toContain("auth.uid() = user_id");
});
test("formulário calcula e salva o total", () => {
  const st = parseRequirements(P);
  const html = renderAppV2({ kind: "saas", brand: "X", items: [{ name: "Pro", price: "R$ 10", description: null }], wa: "", structure: st });
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/" });
  const w = dom.window as any, d = w.document;
  d.querySelector('[data-view="conta"]')?.click() ?? w.document.querySelector('[data-view="painel"]').click();
  const f = d.querySelector("#login"); f.elements.email.value = "a@b.c"; f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  d.querySelector('[data-view="ent_obras"]').click();
  const openEnt = () => { const b = d.querySelector("[data-enew]"); if (b) b.click(); return d.querySelector("#ent"); };
  const ef = openEnt(); ef.elements.titulo.value = "Caneta"; ef.elements.valor.value = "2.5"; ef.elements.quantidade.value = "4";
  ef.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  expect(d.querySelector(".nx-recs").textContent).toContain("10");
});
