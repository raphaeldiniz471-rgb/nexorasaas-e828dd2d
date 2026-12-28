import { describe, it, expect } from "vitest";
import { runEngineV2 } from "../index";
import { applyTabsShell } from "../shell";
import { modularHeroPrompt } from "../app-modular";
const P = `Aplicativo mobile oficial do "Hospital Lumina".
Cores: Fundo branco (#FFFFFF), detalhes em vermelho (#DC2626). Não usar fundo preto.
1. Aba "Início":
   - Pronto atendimento 24 horas com equipe completa
2. Aba "Especialidades":
   - Consulta Cardiologia - R$ 280,00
3. Aba "Corpo Clínico":
   - Dra. Ana Souza: Cardiologista
4. Aba "Localização":
   - Av. Paulista, 1800 - Bela Vista, São Paulo - SP`;
describe("tela inicial premium", () => {
  const r = runEngineV2({ prompt: P });
  if (!r.ok) throw new Error("motor falhou");
  it("nome da marca aparece só no topo e no título, nunca na capa", () => {
    const body = r.html.split("<body")[1];
    expect(body.match(/Hospital Lumina/g)?.length).toBe(1);
    expect(r.html).toContain("<h1>Pronto atendimento 24 horas com equipe completa</h1>");
  });
  it("saudação por horário", () => {
    expect(r.html).toContain('id="nx-gr"');
    expect(r.html).toContain("Boa tarde");
  });
  it("'não usar fundo preto' mantém tema claro travado mesmo com CSS escuro da IA", () => {
    expect(r.html).toContain('data-theme="light"');
    const o = applyTabsShell(r.html, { css: "body{background:#121212}", head: '<div>{{brand}}</div>' }, ["body"]);
    expect(o.html).toContain("nx-light-lock");
    expect(o.html).not.toContain('class="x-hero"');
  });
  it("foto de capa: hospital real, proibido mão com celular", () => {
    const p = modularHeroPrompt(P, "Hospital Lumina");
    expect(p).toContain("hospital");
    expect(p).toContain("no phones");
    expect(p).not.toMatch(/mobile app/i);
  });
});
