import { describe, expect, it } from "bun:test";
import { auditNicheLibrary, auditNicheLibraryPack } from "../niche-library-auditor";
import { NICHE_LIBRARY, detectNiche } from "../niche-library.server";

describe("niche-library-auditor — completude da Biblioteca Oficial", () => {
  it("todos os NichePacks atingem 100% de completude", () => {
    const failed = NICHE_LIBRARY.filter((p) => !auditNicheLibraryPack(p).complete);
    if (failed.length) {
      console.log(
        "Nichos incompletos:",
        failed.map((p) => ({ key: p.key, missing: auditNicheLibraryPack(p).missing })),
      );
    }
    expect(failed.length).toBe(0);
  });

  it("auditNicheLibrary() retorna APPROVED para prompt de academia", () => {
    const r = auditNicheLibrary("Crie um SaaS de academia");
    expect(r.status).toBe("APPROVED");
    expect(r.score).toBe(100);
    expect(r.complete).toBe(true);
    expect(r.nicheKey).toBe("academia");
  });

  it("auditNicheLibrary() retorna NOT_FOUND quando prompt não mapeia nicho", () => {
    const r = auditNicheLibrary("xpto zzz sem contexto");
    expect(r.status).toBe("NOT_FOUND");
    expect(r.errorCode).toBe("NICHE_NOT_FOUND");
  });

  it("detectNiche() continua determinístico para prompts conhecidos", () => {
    expect(detectNiche("Crie um SaaS de academia")?.key).toBe("academia");
    expect(detectNiche("Crie um SaaS de barbearia")?.key).toBe("barbearia");
  });

  it("Pack manipulado (sem landing) é bloqueado com NICHE_LIBRARY_INCOMPLETE", () => {
    const base = NICHE_LIBRARY.find((p) => p.key === "academia")!;
    const broken = { ...base, landing: undefined };
    const r = auditNicheLibraryPack(broken as typeof base);
    expect(r.complete).toBe(false);
    expect(r.errorCode).toBe("NICHE_LIBRARY_INCOMPLETE");
    expect(r.status).toBe("BLOCK_DELIVERY");
  });
});
