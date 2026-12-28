import { describe, it, expect } from "vitest";
import { parseRequirements, compileEntitySchema } from "../structure";
import { renderAppV2 } from "../apps";
import { JSDOM } from "jsdom";

const P = "SaaS para psicólogos com cadastro de pacientes (nome, e-mail, telefone e nascimento), agenda de consultas e financeiro com cobranças.";
describe("estrutura SaaS", () => {
  const req = parseRequirements(P);
  it("parser entende sinônimos e campos explícitos", () => {
    expect(req.entities.map((e) => e.slug)).toEqual(["pacientes", "agendamentos", "lancamentos"]);
    const pac = req.entities[0];
    expect(pac.fields.map((f) => f.type)).toEqual(["text", "email", "phone", "date"]);
    expect(pac.fields[0].required).toBe(true);
    expect(parseRequirements("um app de receitas culinárias simples").entities.length).toBeLessThan(2);
    expect(req.routes.map((r) => r.path)).toContain("/pacientes");
  });
  it("SQL tipado com RLS por dono e sem anon", () => {
    const sql = compileEntitySchema("psi flow", req.entities);
    expect(sql).toContain("public.sx_psi_flow_pacientes");
    expect(sql).toContain("valor numeric(14,2) not null check (valor >= 0)");
    expect((sql.match(/enable row level security/g) ?? []).length).toBe(3);
    expect(sql).not.toMatch(/\banon\b/);
    expect(() => compileEntitySchema("x", [{ slug: "a;drop", label: "x", singular: "x", fields: [] }])).toThrow();
  });
  it("app real: rotas, validação, CRUD, busca, filtro e paginação", async () => {
    const html = renderAppV2({ kind: "saas", brand: "PsiFlow", items: [{ name: "Pro", price: "R$ 50", description: null }], wa: "", structure: req });
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/s/psi?p=/pacientes" });
    const w = dom.window as any, d = w.document;
    w.confirm = () => true;
    // sem login → conta
    expect(d.querySelector("#login")).toBeTruthy();
    const lf = d.querySelector("#login"); lf.elements.email.value = "a@b.com";
    lf.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    expect(d.querySelector(".nx-seedbar")).toBeNull();
    d.querySelector('[data-view="ent_pacientes"]').click();
    expect(w.location.search).toBe("?p=%2Fpacientes");
    // sem exemplos: vazio orienta e abre o primeiro cadastro real
    expect(d.querySelectorAll(".nx-recs .nx-rec").length).toBe(0);
    expect(d.querySelector(".nx-empty").textContent).toMatch(/Nenhum registro em .+ ainda/);
    d.querySelector(".nx-empty [data-enew]").click();
    expect(d.querySelector("#ent")).toBeTruthy();
    const openEnt = () => { const b = d.querySelector("[data-enew]"); if (b) b.click(); return d.querySelector("#ent"); };
    const sub = () => openEnt().dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    sub(); expect(d.querySelector("#ent-err").textContent).toMatch(/Nome é obrigatório/);
    let f = openEnt(); f.elements.nome.value = "Ana"; f.elements.e_mail.value = "ruim"; sub();
    expect(d.querySelector("#ent-err").textContent).toMatch(/E-mail inválido/);
    for (let i = 0; i < 12; i++) { f = openEnt(); f.elements.nome.value = "P" + i; f.elements.e_mail.value = ""; sub(); }
    expect(d.querySelectorAll(".nx-recs .nx-rec").length).toBe(10);
    expect(d.body.textContent).toContain("Página 1 de 2");
    d.querySelector('[data-epg="pacientes:1"]').click();
    expect(d.querySelectorAll(".nx-recs .nx-rec").length).toBe(2);
    const q = d.querySelector(".eq"); q.value = "P11"; q.dispatchEvent(new w.Event("input", { bubbles: true }));
    expect(d.querySelectorAll(".nx-recs .nx-rec").length).toBe(1);
    d.querySelector('[data-eedit^="pacientes:"]').click();
    f = openEnt(); expect(f.elements.nome.value).toBe("P11"); f.elements.nome.value = "Editado"; sub();
    const q2 = d.querySelector(".eq"); q2.value = "Editado"; q2.dispatchEvent(new w.Event("input", { bubbles: true }));
    expect(d.querySelectorAll(".nx-recs .nx-rec").length).toBe(1);
    d.querySelector('[data-edel^="pacientes:"]').click();
    expect(d.body.textContent).toContain("Nenhum resultado");
    d.querySelector('[data-view="ent_lancamentos"]').click();
    f = openEnt(); f.elements.descricao.value = "Sessão"; f.elements.valor.value = "-5"; sub();
    expect(d.querySelector("#ent-err").textContent).toMatch(/positivo/);
    f.elements.valor.value = "150"; f.elements.tipo.value = "Receita"; sub();
    const fil = d.querySelector(".efil"); fil.value = "Despesa"; fil.dispatchEvent(new w.Event("change", { bubbles: true }));
    expect(d.body.textContent).toContain("Nenhum resultado");
    d.querySelector('[data-view="painel"]').click();
    expect(d.body.textContent).toMatch(/R\$\s150,00/);
    expect(w.location.search).toBe("?p=%2Fpainel");
  });
  it("SaaS sem entidades reconhecidas mantém comportamento antigo", () => {
    const html = renderAppV2({ kind: "saas", brand: "X", items: [], wa: "", structure: parseRequirements("algo genérico") });
    expect(html).toContain('"registros"');
  });
});
