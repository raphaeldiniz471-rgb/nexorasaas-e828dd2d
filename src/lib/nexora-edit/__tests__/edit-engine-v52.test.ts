import { describe, expect, it } from "vitest";
import { ensureSemanticIds } from "../semantic-map.server";
import { planSemanticChanges } from "../intent-parser.server";
import { compileChanges } from "../change-engine.server";
import { detectViewport, scopeCss } from "../viewport";
import { detectHighLevelGoal } from "../high-level.server";

const HTML = ensureSemanticIds(`<!doctype html><html><head><title>Barbearia Alfa</title>
<meta name="description" content="antiga"></head><body>
<header><a class="btn" href="#x">Agendar</a></header>
<section><h1>Corte de verdade</h1><p>Texto</p><img src="a.jpg"></section>
<footer><p>Contato</p></footer></body></html>`);

const plan = (p: string) => planSemanticChanges(p, HTML, {}, {});

describe("Edit Engine V52", () => {
  it("renomeia o site inteiro mesmo quando o cadastro ainda diz Novo projeto", () => {
    const r = planSemanticChanges("mude o nome do site para Navalha Imperial", HTML, {}, { brandName: "Novo projeto" });
    expect(r?.changes[0]?.op).toBe("UPDATE_SITE_NAME");
    const compiled = compileChanges(HTML, r?.changes ?? []);
    expect(compiled.ops[0]).toMatchObject({ op: "rename_site", replace: "Navalha Imperial" });
  });

  it("entende variações naturais para definir o nome", () => {
    const r = planSemanticChanges("quero chamar o site de Barbearia Central", HTML, {}, { brandName: "Barbearia Alfa" });
    expect(r?.changes[0]?.new_value).toBe("Barbearia Central");
  });

  it("escopa alteração de celular sem tocar no computador", () => {
    const r = plan("no celular deixa o texto maior");
    expect(r).toBeTruthy();
    const out = compileChanges(HTML, r!.changes);
    const cssOps = out.ops.filter((o) => o.op === "add_css");
    expect(cssOps.length).toBeGreaterThan(0);
    expect(JSON.stringify(cssOps)).toContain("max-width:640px");
  });

  it("entende objetivo de alto nível", () => {
    expect(detectHighLevelGoal("quero o site mais premium")).toBe("premium");
    const r = plan("deixa o site mais premium");
    expect(r!.changes[0]!.op).toBe("APPLY_GOAL");
    const out = compileChanges(HTML, r!.changes);
    expect(out.ops.length).toBeGreaterThan(0);
  });

  it("troca uma cor por outra no site inteiro", () => {
    const r = plan("troque todo o azul por preto");
    expect(r!.changes[0]!.op).toBe("REPLACE_COLOR_ALL");
  });

  it("ajusta tipografia sem regenerar o site", () => {
    const r = plan("deixa os títulos em negrito");
    expect(r!.changes.some((c) => c.op === "SET_TYPOGRAPHY")).toBe(true);
  });

  it("atualiza a descrição do Google", () => {
    const r = plan('mude a meta description para "Barbearia no centro"');
    expect(r!.changes[0]!.op).toBe("SET_SEO");
    const out = compileChanges(HTML, r!.changes);
    expect(out.ops.length).toBe(1);
  });

  it("scopeCss não altera CSS global quando não há dispositivo", () => {
    expect(detectViewport("mude a cor")).toBeNull();
    expect(scopeCss("a{color:red}", null)).toBe("a{color:red}");
  });
});

describe("Renomear site (V53)", () => {
  it("renomeia mesmo quando o nome antigo não está no HTML", () => {
    const r = planSemanticChanges("mude o nome do site para Navalha Imperial", HTML, {}, { brandName: "Inexistente SA" });
    const compiled = compileChanges(HTML, r?.changes ?? []);
    expect(compiled.ops[0]).toMatchObject({ op: "rename_site" });
  });
});
