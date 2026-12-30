import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildProjectContract } from "./project-contract";
import { pickAccentHex, pickPromptPalette } from "../app-blueprint";

describe("Contrato Compartilhado Universal", () => {
  it("monta contrato SaaS com paleta completa e barreira de execução", () => {
    const prompt = "Crie um SaaS chamado Clínica Flow. Fundo: #F7F5F2\nCor principal: #5E7D6A\nDestaque: #C98B6B\nTexto: #1F1E1C";
    const contract = buildProjectContract({ prompt });
    expect(contract.intent.archetype).toBe("saas");
    expect(contract.palette).toMatchObject({ bg: "#F7F5F2", primary: "#5E7D6A", accent: "#C98B6B", fg: "#1F1E1C" });
    expect(contract.execution).toMatchObject({ barrierRequired: true, maxParallelMs: 300_000 });
    expect(contract.backend.security.noDemoRowsInDatabase).toBe(true);
    expect(contract.media.forbidFakeAvatars).toBe(true);
    expect(contract.originalPrompt).toBe(prompt);
  });

  it("extrai entidades e campos explicitamente declarados sem inventar registros", () => {
    const contract = buildProjectContract({ prompt: "Crie um SaaS.\\nEntidade: Clientes | Campos: nome:text, email:email!, status:select" });
    expect(contract.backend.entities).toEqual([{
      slug: "clientes", label: "Clientes",
      fields: [{ name: "nome", type: "text" }, { name: "email", type: "email", required: true }, { name: "status", type: "select" }],
    }]);
    expect(contract.backend.security.noDemoRowsInDatabase).toBe(true);
  });

  it("preserva prompt e instruções de projeto customizado", () => {
    const prompt = "Crie um simulador web de órbitas com física realista.\nInclua controles de velocidade e pausa.\nUse layout responsivo.";
    const contract = buildProjectContract({ prompt });
    expect(contract.intent.archetype).toBe("custom");
    expect(contract.originalPrompt).toBe(prompt);
    expect(contract.execution.unassignedLines).toContain("Inclua controles de velocidade e pausa.");
    expect(contract.execution.unassignedLines).toContain("Use layout responsivo.");
  });

  it("reconhece hex rotulados neutros e quentes sem alterar pickAccentHex", () => {
    expect(pickPromptPalette("Fundo: #F7F5F2\nCor principal: #1F1E1C\nDestaque: #C6A46C\nTexto: #5E7D6A")).toEqual({
      bg: "#F7F5F2", fg: "#5E7D6A", primary: "#1F1E1C", accent: "#C6A46C",
      rawHexes: ["#F7F5F2", "#1F1E1C", "#C6A46C", "#5E7D6A"],
    });
    expect(pickAccentHex("preto (#18181b), laranja (#f97316) e branco (#ffffff)")).toBe("#f97316");
    expect(pickAccentHex("só #000000 e #ffffff")).toBeNull();
  });

  it("remove os fallbacks azuis fixos", () => {
    const style = readFileSync(new URL("./style.ts", import.meta.url), "utf8");
    const runtime = readFileSync(new URL("./software-runtime.ts", import.meta.url), "utf8");
    expect(style).not.toContain("#2457a7");
    expect(style).not.toContain("#7dd3fc");
    expect(runtime).not.toContain("#0b1220");
  });
});
