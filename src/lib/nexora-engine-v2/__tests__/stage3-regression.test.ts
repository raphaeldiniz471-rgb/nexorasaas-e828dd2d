import { describe, it, expect } from "vitest";
import { runEngineV2 } from "../index";

const html = (prompt: string) => { const r = runEngineV2({ prompt }); expect(r.ok).toBe(true); return r.ok ? r : null!; };

const TITAN = "Crie um aplicativo para a academia 'Titan Fitness' focado nos treinos e na evolução dos alunos. O app deve ter ficha de musculação, rotina de exercícios personalizada para cada pessoa e acompanhamento de metas.";
const DERMA = "Crie um aplicativo de cuidados com a pele chamado 'DermaGlow Up' com rotina manhã e noite, diário da pele, lembretes de protetor solar e acompanhamento de evolução.";
const NEXUS = "Crie um aplicativo chamado 'Nexus Reabilita' para pacientes em reabilitação física. O app deve ter anamnese inicial, plano de exercícios de fisioterapia com timer, checklist de medicamentos, registro diário de dor, metas de mobilidade, hidratação, diário de sintomas e acompanhamento de evolução semanal.";

describe("Etapa 3 — cada nicho ganha sua interface nativa", () => {
  it("Titan Fitness vira app de treino (nunca site)", () => {
    const r = html(TITAN);
    expect(r.html).toContain('data-app="modular"');
    expect(r.html).not.toContain("Fale conosco");
  });
  it("DermaGlow vira app de rotina, não loja", () => {
    const r = html(DERMA);
    expect(r.html).toContain('data-app="modular"');
    expect(r.html).not.toContain('data-app="store"');
  });
  it("Nexus Reabilita (nicho mais difícil) traz todas as funções pedidas", () => {
    const r = html(NEXUS);
    expect(r.html).toContain('data-app="modular"');
    for (const k of ["Nexus Reabilita", "Checklist de medicamentos", "Registro diário de dor", "Metas de mobilidade", 'id="m-nav"', "data-tm"]) expect(r.html).toContain(k);
    expect(r.html).not.toContain("Ver planos");
    expect(r.html).not.toContain("Reabilita'");
  });
  it("delivery e loja continuam com seus moldes", () => {
    expect(html("Crie um aplicativo de delivery para a hamburgueria Burger Vault: Smash Burger R$ 28,90; Batata R$ 18,90").html).not.toContain('data-app="modular"');
    expect(html("Crie uma loja de ternos: Terno Slim R$ 200,00; Terno Clássico R$ 190,00").html).not.toContain('data-app="modular"');
  });
});
