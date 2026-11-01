import { describe, it, expect } from "vitest";
import { runEngineV2 } from "../index";
import { applyPromptRead } from "../prompt-read";
const P = `Aplicativo Mobile-First: Hospital & Centro Médico São Lucas
- Estilo: fundo branco (#FFFFFF), acentos em vermelho (#DC2626).
1. Aba "Farmácia":
   * Dipirona 1g - R$ 16,50
2. Aba "Apresentação":
   - História do hospital fundado em 1989.
3. Aba "Planos":
   * Plano Essencial: R$ 189,00 / mês
4. Aba "Perfil":
   - Cadastro e login do usuário.`;
describe("app multi-abas: nome, abas e cor do prompt", () => {
  it("abas, nome e vermelho (não branco)", () => {
    const r = runEngineV2({ prompt: P });
    expect(r.ok && r.stages).toContain("app:tabs");
    if (!r.ok) return;
    expect(r.html).toContain("<title>Hospital &#38; Centro Médico São Lucas</title>");
    expect(r.html).toContain("--p:#DC2626");
    for (const t of ["Farmácia", "Apresentação", "Planos", "Perfil"]) expect(r.html).toContain(`>${t}</button>`);
  });
  it("leitura da IA não apaga linhas de aba", () => {
    const out = applyPromptRead(P, { kind: "other", instructionLines: ['1. Aba "Farmácia":', "3. Aba \"Planos\":"] });
    expect(out.prompt).toContain('Aba "Farmácia"');
  });
});
