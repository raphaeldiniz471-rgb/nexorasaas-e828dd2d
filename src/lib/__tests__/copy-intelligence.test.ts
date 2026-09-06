import { describe, it, expect } from "vitest";
import { buildCopyStrategy, isGenericCopy } from "../copy-intelligence.server";

describe("copy intelligence", () => {
  it("interpreta barbearia premium focada em agendamento", () => {
    const s = buildCopyStrategy({ prompt: "Crie um site premium para uma barbearia focado em agendamento", brand: "Navalha", niche: "barbearia" });
    expect(s.brief.goal).toBe("booking");
    expect(s.brief.tone).toBe("premium");
    expect(s.hero.ctaPrimary).toBe("Agendar horário");
    expect(s.audit.issues).toEqual([]);
  });

  it("muda o CTA e o vocabulário conforme o nicho", () => {
    const r = buildCopyStrategy({ prompt: "site de restaurante italiano", brand: "Fornara", niche: "restaurante" });
    expect(r.hero.ctaPrimary).toBe("Reservar mesa");
    expect(r.lexicon).toContain("sabor");
  });

  it("detecta copy genérica", () => {
    expect(isGenericCopy("Qualidade que você merece")).toBe(true);
    expect(isGenericCopy("Cortes precisos com acabamento na navalha")).toBe(false);
  });

  it("copy minimalista é curta", () => {
    const m = buildCopyStrategy({ prompt: "site minimalista para estúdio", brand: "Studio", niche: "" });
    expect(m.brief.minimal).toBe(true);
    expect(m.hero.subheadline.length).toBeLessThan(120);
    expect(m.imagePolicy).toBe("minimal");
  });
});
