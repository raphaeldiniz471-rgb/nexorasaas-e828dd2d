import { describe, it, expect } from "vitest";
import { isChameleonPrompt, buildChameleonSpec, renderChameleonApp, editChameleon } from "./chameleon";
import { editV2, isV2App } from "./editor";

describe("Molde Camaleão", () => {
  it("detecta app de anotações pessoais", () => expect(isChameleonPrompt("um app para organizar minhas anotações pessoais")).toBe(true));
  it("não captura loja/barbearia", () => {
    expect(isChameleonPrompt("app da barbearia com corte R$ 40")).toBe(false);
    expect(isChameleonPrompt("app de delivery de pizza")).toBe(false);
  });
  it("monta notas sem rota nem preço", () => {
    const h = renderChameleonApp(buildChameleonSpec("app para minhas anotações", "Notas"));
    expect(h).toContain('id="nx-cham"');
    expect(h).not.toMatch(/Rota|R\$\s?\d|wa\.me/);
  });
  it("tarefas ganham conclusão", () => expect(buildChameleonSpec("app de tarefas", "X").fields.some((f) => f.type === "check")).toBe(true));
  it("usa categorias do prompt", () => expect(buildChameleonSpec("app de notas. Categorias: Faculdade, Casa", "X").categories).toEqual(["Faculdade", "Casa"]));
  it("editor adiciona e renomeia categoria e campo", () => {
    let h = renderChameleonApp(buildChameleonSpec("app de notas", "N"));
    expect(isV2App(h)).toBe(true);
    h = editChameleon(h, "adicione a categoria Viagem")!.html;
    h = editChameleon(h, "mude a categoria Pessoal para Casa")!.html;
    const r = editV2(h, "adicione um campo de prioridade nas notas");
    expect(r.changes[0]).toMatch(/Prioridade/);
    const s = JSON.parse(r.html.match(/id="nx-cham">([\s\S]*?)<\/script>/)![1]);
    expect(s.categories).toEqual(["Casa", "Trabalho", "Ideias", "Viagem"]);
    expect(s.fields.some((f: { type: string }) => f.type === "select")).toBe(true);
  });
});
