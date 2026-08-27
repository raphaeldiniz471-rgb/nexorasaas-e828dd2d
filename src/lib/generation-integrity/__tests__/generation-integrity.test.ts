import { describe, expect, it } from "vitest";
import { ALLOW_GENERATED_CONTENT } from "@/lib/generation-fidelity/content-policy";
import { interpretUserPrompt } from "../../prompt-intelligence";
import { sanitizeSemanticContext } from "../../semantic-sanitizer";
import { buildGenerationInput, redactRawPromptForGeneration, buildBrandEntity, isBrandFragment } from "../../generation-input-firewall";
import { auditGenerationFidelity } from "../../generation-fidelity";
import {
  buildProvenanceLedger,
  classifySessionContext,
  derivedCopyUnit,
  evaluateGenerationIntegrity,
  extractFragments,
  factualFragments,
  hasEvidence,
  instructionFragments,
  localRecompose,
  auditUnknownFacts,
  auditInternalMetadata,
} from "../index";

const TORQUE = `Quero criar um site para a Torque Garage, uma oficina especializada em manutenção e cuidados automotivos.
A ideia é passar confiança e proximidade, mas sem deixar o negócio com cara de oficina antiga.
A Torque Garage trabalha com troca de óleo, revisão preventiva, alinhamento, balanceamento, freios e diagnóstico automotivo.
A oficina quer aumentar o número de agendamentos e também apresentar melhor seus serviços.`;

function pipeline(prompt: string, session = "") {
  const raw = interpretUserPrompt(prompt, session);
  const { clean, context } = sanitizeSemanticContext(raw);
  const firewall = buildGenerationInput(clean, context);
  const ledger = buildProvenanceLedger({ clean, ctx: context, firewall, sessionContext: session });
  return { clean, context, firewall, ledger };
}

const page = (body: string) =>
  `<!doctype html><html><head><title>Torque Garage</title></head><body>${body}</body></html>`;

describe("Fragmentos semânticos — frases mistas", () => {
  it("separa instrução de fato na mesma frase", () => {
    const frags = extractFragments("Crie um site para a Torque Garage, uma oficina especializada em manutenção.");
    expect(frags.some((f) => f.kind === "instruction")).toBe(true);
    const factual = frags.filter((f) => f.kind === "factual").map((f) => f.text.toLowerCase());
    expect(factual.join(" ")).toContain("torque garage");
    expect(factual.join(" ")).toContain("oficina");
  });

  it("não perde fatos na redação do prompt bruto", () => {
    const residual = redactRawPromptForGeneration(TORQUE).toLowerCase();
    expect(residual).toContain("torque garage");
    expect(residual).toContain("troca de óleo");
    expect(residual).not.toContain("quero criar um site");
  });

  it("lista instruções isoladas", () => {
    const instr = instructionFragments("Quero criar um site para a Torque Garage. Faça algo profissional.");
    expect(instr.length).toBeGreaterThan(0);
    expect(instr.join(" ").toLowerCase()).toContain("site");
  });

  it("fragmento puramente factual não é classificado como instrução", () => {
    expect(factualFragments("A oficina fica em Niterói").length).toBe(1);
  });
});

describe("Proveniência", () => {
  it("registra unidades com origem, confiança e derivedFrom", () => {
    const { ledger } = pipeline(TORQUE);
    for (const u of ledger.units) {
      expect(typeof u.value).toBe("string");
      expect(Array.isArray(u.derivedFrom)).toBe(true);
      expect(typeof u.publishable).toBe("boolean");
      expect(typeof u.derivable).toBe("boolean");
    }
    expect(ledger.units.some((u) => u.type === "BRAND_IDENTITY" && u.source === "USER_PROVIDED")).toBe(true);
  });

  it("copy derivada legítima é AI_DERIVED e rastreável", () => {
    const unit = derivedCopyUnit("Confiança para cuidar do seu carro.", [
      "positioning:trust",
      "business:automotive-workshop",
    ]);
    expect(unit.source).toBe("AI_DERIVED");
    expect(unit.publishable).toBe(true);
    expect(unit.derivedFrom.length).toBe(2);
  });

  it("fatos sem evidência não têm origem", () => {
    const { ledger } = pipeline(TORQUE);
    expect(hasEvidence(ledger, "Torque Garage")).toBe(true);
    expect(hasEvidence(ledger, "15 anos de experiência")).toBe(false);
  });

  it("sessionContext vira unidades classificadas, não entrada crua", () => {
    const units = classifySessionContext("Usuário: A oficina fica em Niterói e atende aos sábados.");
    expect(units.length).toBeGreaterThan(0);
    expect(units.every((u) => u.source === "USER_PROVIDED" && u.derivedFrom[0] === "session")).toBe(true);
  });

  it("briefing entra na evidência e libera o dado correspondente", () => {
    const session = "Usuário: nosso telefone é (21) 99700-2538";
    const { ledger } = pipeline(TORQUE, session);
    expect(hasEvidence(ledger, "(21) 99700-2538")).toBe(true);
  });
});

describe("Fatos desconhecidos / não autorizados", () => {
  const { ledger } = pipeline(TORQUE);

  it.skipIf(ALLOW_GENERATED_CONTENT)("bloqueia anos de experiência inventados", () => {
    const v = auditUnknownFacts(page("<p>Atendemos há 15 anos de experiência no mercado.</p>"), ledger);
    expect(v.some((x) => x.code.startsWith("UNKNOWN_FACT") && x.severity === "CRITICAL")).toBe(true);
  });

  it.skipIf(ALLOW_GENERATED_CONTENT)("bloqueia número de clientes inventado", () => {
    const v = auditUnknownFacts(page("<p>Mais de 5.000 clientes satisfeitos</p>"), ledger);
    expect(v.length).toBeGreaterThan(0);
  });

  it.skipIf(ALLOW_GENERATED_CONTENT)("bloqueia telefone, preço e endereço inventados", () => {
    const v = auditUnknownFacts(
      page("<p>R$ 199,90</p><p>(21) 99999-1234</p><p>Rua das Flores, 120</p>"),
      ledger,
    );
    const codes = v.map((x) => x.code);
    expect(codes).toContain("UNKNOWN_FACT_PRICE");
    expect(codes).toContain("UNKNOWN_FACT_PHONE");
    expect(codes).toContain("UNKNOWN_FACT_ADDRESS");
  });

  it.skipIf(ALLOW_GENERATED_CONTENT)("bloqueia depoimento fabricado", () => {
    const v = auditUnknownFacts(
      page('<p>"Fiz a revisão e o atendimento foi impecável do início ao fim." — João</p>'),
      ledger,
    );
    expect(v.some((x) => x.code === "UNAUTHORIZED_FACT")).toBe(true);
  });

  it("não bloqueia copy criativa sem fato", () => {
    const v = auditUnknownFacts(
      page("<h1>Cuidado próximo para o seu carro</h1><p>Um atendimento mais direto, sem enrolação.</p>"),
      ledger,
    );
    expect(v).toEqual([]);
  });

  it("metadados internos são bloqueados", () => {
    expect(auditInternalMetadata(page("<p>semanticType da marca</p>")).length).toBeGreaterThan(0);
    expect(auditInternalMetadata(page("<p>Revisão preventiva completa</p>"))).toEqual([]);
  });
});

describe("Brand entity", () => {
  it("protege slogan fornecido e nomes compostos", () => {
    const b = buildBrandEntity("Casa do Pão", ["Feito todo dia"])!;
    expect(isBrandFragment("Feito todo dia", b)).toBe(false);
    expect(isBrandFragment("Casa", b)).toBe(true);
    expect(isBrandFragment("Casa do Pão", b)).toBe(false);
  });

  it("protege nomes com números e em outros idiomas", () => {
    const b = buildBrandEntity("Studio 22 Hair")!;
    expect(isBrandFragment("Studio", b)).toBe(true);
    expect(isBrandFragment("Studio 22 Hair", b)).toBe(false);
  });
});

describe("Local recompose", () => {
  it("remove apenas o heading contaminado", () => {
    const html = page("<h1>Quero criar um site para a Torque Garage</h1><h2>Revisão preventiva</h2>");
    const { html: fixed, fixes } = localRecompose(html, [
      {
        code: "INSTRUCTION_LEAK",
        dimension: "content",
        severity: "CRITICAL",
        message: "instrução publicada",
        evidence: "Quero criar um site para a Torque Garage",
        repair: "remover",
      },
    ]);
    expect(fixes.length).toBe(1);
    expect(fixed).not.toContain("Quero criar um site");
    expect(fixed).toContain("Revisão preventiva");
  });
});

describe("Gate final de integridade", () => {
  const { context, clean, firewall, ledger } = pipeline(TORQUE);

  const audit = (html: string) =>
    auditGenerationFidelity({ html, ctx: context, clean, firewall, ledger });

  it.skipIf(ALLOW_GENERATED_CONTENT)("reprova quando existe fato sem origem", () => {
    const html = page("<h1>Torque Garage</h1><p>Mais de 5.000 clientes satisfeitos</p>");
    const report = audit(html);
    const result = evaluateGenerationIntegrity({ html, report, ledger, rawPrompt: TORQUE });
    expect(result.approved).toBe(false);
    expect(result.checklist.unknown_factual_claims).toBeGreaterThan(0);
    expect(result.verdict === "RECOMPOSE" || result.verdict === "SAFE_FALLBACK").toBe(true);
  });

  it("raw prompt usado como copy é detectado (rawPromptUsageInGeneration > 0)", () => {
    const html = page("<h1>Torque Garage</h1><p>A Torque Garage trabalha com troca de óleo, revisão preventiva, alinhamento, balanceamento, freios e diagnóstico automotivo</p>");
    const report = audit(html);
    const result = evaluateGenerationIntegrity({ html, report, ledger, rawPrompt: TORQUE });
    expect(result.rawPromptUsageInGeneration).toBeGreaterThan(0);
  });

  it("produz as 8 dimensões e o overallIntegrityScore", () => {
    const html = page("<h1>Torque Garage</h1>");
    const result = evaluateGenerationIntegrity({ html, report: audit(html), ledger, rawPrompt: TORQUE });
    for (const d of [
      "semanticIntegrity",
      "factualIntegrity",
      "instructionIntegrity",
      "brandIntegrity",
      "structuralIntegrity",
      "copyIntegrity",
      "provenanceIntegrity",
      "visualIntentIntegrity",
    ] as const) {
      expect(typeof result.scores[d]).toBe("number");
    }
    expect(typeof result.scores.overallIntegrityScore).toBe("number");
  });
});
