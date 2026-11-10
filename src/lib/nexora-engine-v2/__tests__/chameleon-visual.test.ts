import { describe, it, expect } from "vitest";
import { buildChameleonSpec, renderChameleonApp, chameleonLook, pickChameleonBrand } from "../chameleon";
import { runEngineV2 } from "../index";

const P = 'Aplicativo QuickNotes para minhas anotações. Fundo escuro grafite (#0b0b0d), detalhes em âmbar (#f59e0b).\nAbas: Início, Minhas Notas, Categorias, Perfil';

describe("Camaleão só faz funções; visual vem da IA/prompt", () => {
  it("destaque é o âmbar, não a cor do fundo", () => {
    const l = chameleonLook(P, "QuickNotes");
    expect(l.color).toBe("#f59e0b");
    expect(l.bg).toBe("#0b0b0d");
    expect(l.theme).toBe("dark");
  });
  it("lê o nome 'Aplicativo QuickNotes'", () => expect(pickChameleonBrand(P)).toBe("QuickNotes"));
  it("mostra a capa da IA no topo", () => {
    const h = renderChameleonApp({ ...buildChameleonSpec(P, "QuickNotes"), hero: "https://x.test/capa.webp" });
    expect(h).toContain('class="hero"');
    expect(h).toContain("https://x.test/capa.webp");
  });
  it("salva em chave sincronizada com a conta e tem tela de entrar", () => {
    const h = renderChameleonApp(buildChameleonSpec(P, "QuickNotes"));
    expect(h).toContain("K='entry:cham:'+");
    expect(h).toContain('id="nx-gate"');
  });
  it("pipeline usa o nome certo e a capa", () => {
    const r = runEngineV2({ prompt: P, projectName: "x", visuals: { logo: null, hero: "https://x.test/h.webp", icons: [] } } as never);
    expect(r.ok && r.html).toContain("<title>QuickNotes</title>");
    expect(r.ok && r.html).toContain("https://x.test/h.webp");
  });
});
