import { describe, it, expect } from "vitest";
import { runEngineV2 } from "../index";

const notes = `Crie um aplicativo de anotações chamado QuickNotes.
Abas: Início, Minhas Notas, Categorias, Perfil
Minhas Notas:
- Projeto Nexora
- Lista de Compras
Categorias: Trabalho, Pessoal, Ideias`;

describe("Camaleão dentro das abas declaradas", () => {
  it("app de notas com abas ganha botão + e gaveta de edição", () => {
    const r = runEngineV2({ prompt: notes, projectName: "QuickNotes" } as never);
    expect(r.ok).toBe(true);
    const h = (r as { html: string }).html;
    expect(h).toContain('id="fab"');
    expect(h).toContain('id="fm"');
    expect(h).toContain("Minhas Notas");
    expect(h).toContain("Projeto Nexora");
  });
  it("barbearia com abas continua no molde de abas", () => {
    const r = runEngineV2({ prompt: `App da Barbearia X\nAbas: Início, Serviços, Barbeiros, Unidade\nServiços:\n- Corte R$ 40`, projectName: "X" } as never);
    expect((r as { stages: string[] }).stages).not.toContain("app:chameleon-tabs");
  });
});
