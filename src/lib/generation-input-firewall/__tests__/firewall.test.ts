import { describe, expect, it } from "vitest";
import { interpretUserPrompt } from "../../prompt-intelligence";
import { sanitizeSemanticContext } from "../../semantic-sanitizer";
import { auditFirewallLeakage } from "../../generation-fidelity/firewall-leakage-auditor";
import {
  buildFirewallDirective,
  buildGenerationInput,
  isBrandFragment,
  redactRawPromptForGeneration,
  stripBrandFragments,
} from "../index";
import { buildBrandEntity } from "../brand-entity";

const TORQUE = `Quero criar um site para a Torque Garage, uma oficina especializada em manutenção e cuidados automotivos.
A ideia é passar confiança e proximidade, mas sem deixar o negócio com cara de oficina antiga.
Quero algo que faça o cliente entender rapidamente que pode levar o carro para manutenção e saber mais sobre os serviços disponíveis.
A Torque Garage trabalha com troca de óleo, revisão preventiva, alinhamento, balanceamento, freios e diagnóstico automotivo.
A oficina quer aumentar o número de agendamentos e também apresentar melhor seus serviços para pessoas que ainda não conhecem a empresa.`;

const build = (prompt: string) => {
  const raw = interpretUserPrompt(prompt, "");
  const { clean, context } = sanitizeSemanticContext(raw);
  return { clean, context, input: buildGenerationInput(clean, context) };
};

describe("V40.2 — Generation Input Firewall", () => {
  it("mantém a marca como entidade indivisível", () => {
    const b = buildBrandEntity("Torque Garage")!;
    expect(b.canonicalName).toBe("Torque Garage");
    expect(b.tokens).toEqual(["Torque", "Garage"]);
    expect(isBrandFragment("Torque", b)).toBe(true);
    expect(isBrandFragment("Garage", b)).toBe(true);
    expect(isBrandFragment("Torque Garage", b)).toBe(false);
    expect(stripBrandFragments(["Torque", "Troca de óleo"], b)).toEqual(["Troca de óleo"]);
  });

  it("classifica valores atomicamente (type/source/confidence/publishable/derivable)", () => {
    const { input } = build(TORQUE);
    for (const v of [...input.allowed, ...input.forbidden]) {
      expect(typeof v.value).toBe("string");
      expect(typeof v.type).toBe("string");
      expect(typeof v.confidence).toBe("number");
      expect(typeof v.publishable).toBe("boolean");
      expect(typeof v.derivable).toBe("boolean");
    }
  });

  it("instrução nunca é publicável nem derivável", () => {
    const { input } = build(TORQUE);
    expect(input.instructions.length).toBeGreaterThan(0);
    expect(input.instructions.every((i) => !i.publishable && !i.derivable)).toBe(true);
  });

  it("objetivo e preferência não são publicáveis, mas são deriváveis", () => {
    const { input } = build(TORQUE);
    expect([...input.goals, ...input.preferences].every((v) => !v.publishable && v.derivable)).toBe(true);
  });

  it("redige o prompt bruto removendo frases operacionais", () => {
    const red = redactRawPromptForGeneration(TORQUE);
    expect(red.toLowerCase()).not.toContain("quero criar um site");
    expect(red.toLowerCase()).not.toContain("quero algo que");
  });

  it("a diretiva entregue ao gerador não contém o pedido literal", () => {
    const { input } = build(TORQUE);
    const dir = buildFirewallDirective(input);
    expect(dir).toContain("INSTRUCTION (execução, nunca conteúdo)");
    expect(dir).toContain("Torque Garage");
    expect(dir.split("TEXTOS LITERAIS PROIBIDOS")[0]).not.toContain("Quero criar um site para a Torque Garage");
  });

  it("não usa prompt bruto como fallback quando falta informação", () => {
    const { input } = build("Quero criar um site.");
    expect(input.brand).toBeNull();
    expect(input.allowed.every((v) => !/quero criar um site/i.test(v.value))).toBe(true);
  });
});

describe("V40.2 — Leakage auditor (V41)", () => {
  const { input } = build(TORQUE);
  const audit = (html: string) => auditFirewallLeakage(html, input);

  it("detecta INSTRUCTION_LEAK", () => {
    const v = audit("<h1>Quero criar um site para a Torque Garage</h1><p>oficina</p>");
    expect(v.some((x) => x.code === "INSTRUCTION_LEAK" && x.severity === "CRITICAL")).toBe(true);
  });

  it("detecta 'quero quero criar um'", () => {
    const v = audit("<h1>Quero quero criar um site novo</h1>");
    expect(v.some((x) => x.severity === "CRITICAL")).toBe(true);
  });

  it("detecta RAW_PROMPT_LEAK de frase contextual longa", () => {
    const v = audit(
      "<h2>A ideia é passar confiança e proximidade, mas sem deixar o negócio com cara de oficina antiga</h2>",
    );
    expect(v.some((x) => x.code === "RAW_PROMPT_LEAK" || x.code === "INSTRUCTION_LEAK")).toBe(true);
  });

  it("detecta LABEL_LEAK", () => {
    const v = audit("<h2>Apresentação</h2><p>Revisão preventiva</p>");
    expect(v.some((x) => x.code === "LABEL_LEAK")).toBe(true);
  });

  it("detecta BRAND_FRAGMENT_LEAK", () => {
    const v = audit("<h2>Torque</h2><p>Serviço</p>");
    expect(v.some((x) => x.code === "BRAND_FRAGMENT_LEAK")).toBe(true);
  });

  it("detecta TEMPLATE_LEAK ('Torque com método' e 'conheça o trabalho nesta página')", () => {
    expect(audit("<h1>Torque com método</h1>").some((x) => x.code === "TEMPLATE_LEAK")).toBe(true);
    expect(
      audit("<h1>Torque Garage — conheça o trabalho nesta página</h1>").some((x) => x.code === "TEMPLATE_LEAK"),
    ).toBe(true);
  });

  it("detecta CONTEXT_REPETITION_LEAK", () => {
    const h = "<h2>Cuidado preciso para o seu carro</h2>";
    expect(audit(h + h + h).some((x) => x.code === "CONTEXT_REPETITION_LEAK")).toBe(true);
  });

  it("não bloqueia criatividade legítima (copy derivada)", () => {
    const html = `<h1>Confiança para cuidar do seu carro</h1>
      <h2>Torque Garage</h2>
      <p>Troca de óleo, revisão preventiva, alinhamento, balanceamento, freios e diagnóstico automotivo.</p>
      <a href="#agendar">Agendar manutenção</a>`;
    expect(audit(html).filter((x) => x.severity === "CRITICAL" || x.severity === "HIGH")).toHaveLength(0);
  });
});

describe("V40.2 — Regressão Torque Garage", () => {
  it("extrai marca, negócio, serviços e objetivo corretos", () => {
    const { clean, context, input } = build(TORQUE);
    expect(clean.brandName).toBe("Torque Garage");
    expect(clean.businessType).toBe("oficina");
    expect(clean.positioning).toBe("confiança + proximidade");
    expect(clean.businessGoal).toBe("increase_bookings");
    expect(context.conversionGoal.value).toBe("booking");
    expect(input.services.length).toBeGreaterThanOrEqual(4);
    const dir = buildFirewallDirective(input).toLowerCase();
    expect(dir).toContain("troca de óleo");
    expect(dir).toContain("revisão preventiva");
  });
});
