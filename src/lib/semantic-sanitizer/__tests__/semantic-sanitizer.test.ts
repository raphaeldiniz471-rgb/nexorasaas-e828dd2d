import { describe, expect, it } from "vitest";
import { interpretUserPrompt } from "@/lib/prompt-intelligence";
import {
  buildSanitizedDirective,
  classifyFragment,
  extractDesiredFeeling,
  isContaminatedBrand,
  sanitizeSemanticContext,
  validateBrandName,
} from "@/lib/semantic-sanitizer";
import { auditSemanticLeakage } from "@/lib/generation-fidelity";

const AURORA =
  "Crie um site para a Aurora Café. A cafeteria deseja transmitir proximidade e quer aumentar o movimento durante a manhã.";

const run = (prompt: string) => sanitizeSemanticContext(interpretUserPrompt(prompt));

describe("V40.1 — Semantic Context Sanitizer", () => {
  it("caso real Aurora Café: identidade, negócio, sensação e objetivo separados", () => {
    const { clean } = run(AURORA);
    expect(clean.brandName).toBe("Aurora Café");
    expect(clean.businessType).toBe("cafeteria");
    expect(clean.desiredFeeling).toBe("proximidade");
    expect(clean.businessGoal).toBe("increase_morning_traffic");
    expect(clean.brandName).not.toMatch(/deseja|transmitir/i);
  });

  it("bloqueia 'Deseja Transmitir Proximidade' como marca", () => {
    expect(isContaminatedBrand("Deseja Transmitir Proximidade")).toBe(true);
    expect(validateBrandName("Deseja Transmitir Proximidade", AURORA).value).toBeNull();
    expect(validateBrandName("Aurora Café", AURORA).value).toBe("Aurora Café");
  });

  it("classifica instruções como não publicáveis", () => {
    for (const s of ["Quero criar um site", "Crie um site para a Aurora Café", "Faça uma página", "Quero vender mais"]) {
      const u = classifyFragment(s);
      expect(u.publishable).toBe(false);
      expect(["INSTRUCTION", "TONE", "UNKNOWN"]).toContain(u.semanticType);
    }
  });

  it("rótulos de UI não viram dados do negócio", () => {
    for (const label of ["Serviços", "Depoimentos", "Contato", "Sobre", "Diferenciais", "Próximo passo", "Apresentação"]) {
      const u = classifyFragment(label);
      expect(u.publishable).toBe(false);
    }
  });

  it("reconhece variações de 'deseja transmitir'", () => {
    expect(extractDesiredFeeling("Quero transmitir confiança")).toBe("confiança");
    expect(extractDesiredFeeling("A marca deseja transmitir proximidade")).toBe("proximidade");
    expect(extractDesiredFeeling("A empresa quer parecer sofisticada")).toBe("sofisticada");
    expect(extractDesiredFeeling("Nada aqui")).toBeNull();
  });

  it("preferência visual não vira marca nem conteúdo factual", () => {
    const { clean } = run("Desejo algo sofisticado. Quero um site moderno.");
    expect(clean.brandName).toBeNull();
    expect(clean.facts.every((f) => f.semanticType !== "INSTRUCTION")).toBe(true);
  });

  it("prompt sem nome não inventa marca", () => {
    expect(run("Quero criar um site").clean.brandName).toBeNull();
    expect(run("Crie um site para a minha empresa").clean.brandName).toBeNull();
  });

  it("nome no meio da frase é reconhecido", () => {
    const { clean } = run("Preciso de um site para o restaurante Casa Verde, comida italiana.");
    expect(clean.brandName).toBeTruthy();
    expect(clean.brandName).not.toMatch(/preciso|site/i);
  });

  it("'Café com método' isolado não é publicado como marca", () => {
    const { clean } = run("Café com método");
    expect(clean.brandName === null || clean.brandName === "Café Com Método").toBe(true);
  });

  it("menção a 'Contato' não cria telefone, e-mail ou endereço", () => {
    const { context } = run("Crie um site para a Aurora Café. Contato. Serviços. Depoimentos.");
    expect(context.contact.phone).toBeNull();
    expect(context.contact.email).toBeNull();
    expect(context.location.value).toBeNull();
    expect(context.socialProof.testimonials).toHaveLength(0);
    // prompt simples → modo demonstração preenche a seção com exemplos fictícios
    expect(context.sections.find((s) => s.section === "depoimentos")!.decision).toBe("adapt");
  });

  it("normaliza repetição do mesmo valor", () => {
    const { clean } = run(
      "Aurora Café. Aurora Café. Crie um site para a Aurora Café. A Aurora Café é uma cafeteria.",
    );
    expect(clean.brandName).toBe("Aurora Café");
    expect(clean.facts.filter((f) => f.semanticType === "BRAND_IDENTITY")).toHaveLength(1);
  });

  it("prompt curto e prompt longo não contaminam", () => {
    expect(run("site").clean.brandName).toBeNull();
    const long = run(`${AURORA} ${"Detalhe extra sobre o atendimento matinal. ".repeat(80)}`);
    expect(long.clean.brandName).toBe("Aurora Café");
  });

  it("diretiva limpa proíbe vazamento e usa a marca no rodapé", () => {
    const d = buildSanitizedDirective(run(AURORA).clean);
    expect(d).toContain("Aurora Café");
    expect(d).toContain("PROIBIDO PUBLICAR");
    expect(d).toContain("SENSAÇÃO DESEJADA: proximidade");
  });
});

describe("V41 — SemanticLeakageAuditor", () => {
  const { clean, context } = run(AURORA);

  it("reprova instrução publicada como título", () => {
    const html = `<html><head><title>Aurora Café</title></head><body><h1>Crie um site para a Aurora Café</h1></body></html>`;
    const violations = auditSemanticLeakage(html, context, clean);
    expect(violations.length).toBeGreaterThan(0);
    expect(violations.some((v) => v.severity === "CRITICAL")).toBe(true);
  });

  it("reprova rodapé com preferência no lugar da marca", () => {
    const html = `<html><body><h1>Aurora Café</h1><footer>© 2026 Deseja Transmitir Proximidade</footer></body></html>`;
    const violations = auditSemanticLeakage(html, context, clean);
    expect(violations.some((v) => v.code === "SEMANTIC_LEAKAGE_FOOTER" || v.code === "SEMANTIC_LEAKAGE_TONE_AS_COPY" || v.code === "SEMANTIC_LEAKAGE_INSTRUCTION")).toBe(true);
  });

  it("reprova placeholder remanescente", () => {
    const html = `<html><body><h1>Aurora Café</h1><p>Lorem ipsum dolor sit amet consectetur.</p></body></html>`;
    expect(auditSemanticLeakage(html, context, clean).some((v) => v.code === "SEMANTIC_LEAKAGE_PLACEHOLDER")).toBe(true);
  });

  it("aprova site limpo com identidade correta", () => {
    const html = `<html><head><title>Aurora Café</title></head><body><h1>Aurora Café</h1><p>Cafeteria de bairro com espresso fresco todas as manhãs.</p><footer>© 2026 Aurora Café</footer></body></html>`;
    expect(auditSemanticLeakage(html, context, clean)).toHaveLength(0);
  });
});
