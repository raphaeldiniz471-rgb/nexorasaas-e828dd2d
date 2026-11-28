import { describe, it, expect } from "vitest";
import { parseRequirements } from "../structure";
import { detectAppKind } from "../apps";
import { runEngineV2 } from "../index";

const P = "Crie um SaaS chamado MedCore para gestão hospitalar. Módulos: pacientes (nome, cpf), leitos (número, ala, status), internações (paciente, valor diária, dias, Total = valor diária * dias), matérias-primas (nome, estoque). Planos: Essencial R$ 99, Pro R$ 249.";

describe("entidades declaradas no prompt", () => {
  it("usa exatamente as entidades pedidas, sem 'Chamados' do nome", () => {
    const r = parseRequirements(P);
    expect(r.entities.map((e) => e.label)).toEqual(["Pacientes", "Leitos", "Internações", "Matérias-primas"]);
    const tot = r.entities[2].fields.find((f) => f.name === "total");
    expect(tot?.type).toBe("calc");
  });
  it("SaaS explícito de cotações não vira marketplace", () => {
    expect(detectAppKind("SaaS chamado CotaB2B, marketplace de fornecedores e cotações")).toBe("saas");
  });
  it("marca e subtítulo vêm do prompt, nunca nome de plano", () => {
    const r = runEngineV2({ prompt: P });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.html).toContain("<title>MedCore");
      const match = r.html.match(/id="nx-data">([\s\S]*?)<\/script>/);
      expect(JSON.parse(match?.[1] ?? "{}").ent.map((e: { slug: string }) => e.slug)).toEqual(["pacientes", "leitos", "internacoes", "materias_primas"]);
    }
  });
});
