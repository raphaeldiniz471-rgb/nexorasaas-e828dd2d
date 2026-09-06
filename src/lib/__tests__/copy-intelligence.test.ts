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

import { extractBrandIdentity, auditBrandConsistency, enforceBrandConsistency } from "../brand-identity";

describe("brand identity", () => {
  it("extrai nome em caixa alta preservando a escrita", () => {
    const b = extractBrandIdentity("Crie um site para a BLACKLINE BARBER CLUB, uma barbearia premium com foco em agendamento");
    expect(b.name).toBe("BLACKLINE BARBER CLUB");
    expect(b.explicit).toBe(true);
    expect(b.businessType).toBe("barbearia");
  });

  it("extrai nome em frases naturais", () => {
    expect(extractBrandIdentity("Crie um site para a barbearia Blackline Barber Club.").name).toBe("Blackline Barber Club");
    expect(extractBrandIdentity("Quero criar um site para minha empresa chamada Nexora.").name).toBe("Nexora");
    expect(extractBrandIdentity("Faça uma página para o restaurante Sabor da Serra.").name).toBe("Sabor da Serra");
    expect(extractBrandIdentity("Minha marca se chama Aurora.").name).toBe("Aurora");
  });

  it("usa placeholder editável quando não há nome", () => {
    const b = extractBrandIdentity("quero um site de barbearia moderno com fundo escuro");
    expect(b.placeholder).toBe(true);
    expect(b.name).toBe("[Nome da barbearia]");
  });

  it("audita e corrige identidade no HTML final", () => {
    const html = '<title>Nossa empresa</title><header>Nossa empresa</header><main><h1>x</h1></main><footer>Nossa empresa</footer>';
    expect(auditBrandConsistency(html, "BLACKLINE BARBER CLUB").ok).toBe(false);
    const fixed = enforceBrandConsistency(html, "BLACKLINE BARBER CLUB");
    expect(auditBrandConsistency(fixed, "BLACKLINE BARBER CLUB").ok).toBe(true);
  });
});
