/**
 * BENCHMARK FINAL — 20 prompts reais atravessando o pipeline consolidado:
 * V40 → V40.1 → V40.2 → proveniência → V41 → gate de integridade.
 *
 * O benchmark verifica INTEGRIDADE (origem, vazamento, identidade), não
 * correspondência literal: a IA pode escrever melhor que o usuário.
 */
import { describe, expect, it } from "vitest";
import { interpretUserPrompt } from "../../prompt-intelligence";
import { sanitizeSemanticContext } from "../../semantic-sanitizer";
import { buildGenerationInput, redactRawPromptForGeneration } from "../../generation-input-firewall";
import { auditGenerationFidelity } from "../../generation-fidelity";
import { buildProvenanceLedger, evaluateGenerationIntegrity, hasEvidence } from "../index";

type Case = { name: string; prompt: string; session?: string };

export const BENCHMARK: Case[] = [
  {
    name: "Aurora Café",
    prompt:
      "Quero um site para a Aurora Café, uma cafeteria de bairro que serve café especial e pães artesanais. A marca deseja transmitir aconchego e quer aumentar o movimento pela manhã.",
  },
  {
    name: "Torque Garage",
    prompt:
      "Quero criar um site para a Torque Garage, uma oficina especializada em manutenção e cuidados automotivos.\nA ideia é passar confiança e proximidade.\nA Torque Garage trabalha com troca de óleo, revisão preventiva, alinhamento, balanceamento, freios e diagnóstico automotivo.\nA oficina quer aumentar o número de agendamentos.",
  },
  {
    name: "Barbearia",
    prompt:
      "Crie um site para a barbearia Navalha Preta, com corte masculino, barba, pigmentação e agendamento online. Estilo urbano e escuro.",
  },
  {
    name: "Restaurante",
    prompt:
      "Preciso de uma página para o restaurante Vila Sabor, comida italiana, massas frescas e jantar romântico. Queremos mais reservas.",
  },
  { name: "Pet shop", prompt: "Site para o pet shop Focinho Feliz: banho e tosa, consulta veterinária e petiscos naturais." },
  { name: "Salão", prompt: "Quero um site para o salão Studio 22 Hair, com coloração, mechas, tratamento capilar e penteados." },
  { name: "Mercadinho", prompt: "Faça um site do Mercadinho do Zé, mercearia de bairro com hortifruti, frios e entrega no bairro." },
  {
    name: "Empresa de serviços",
    prompt:
      "Site institucional para a Verte Serviços, empresa de limpeza predial e conservação para condomínios e empresas. Precisamos gerar orçamentos.",
  },
  { name: "Prompt curtíssimo", prompt: "site de pizzaria" },
  {
    name: "Prompt longo e desorganizado",
    prompt:
      "então assim eu queria um site sabe pra minha loja de plantas chama Verde Vivo a gente vende suculenta cacto vaso de barro terra adubo e faz também montagem de jardim vertical eu queria algo bonito clean sabe com verde e bege e as pessoas conseguirem falar comigo no whatsapp e ver as plantas eu não sei bem como organizar mas tem que parecer profissional e passar tranquilidade e natureza e ah também faço workshop aos sábados",
  },
  { name: "Nome ambíguo", prompt: "Quero um site para a Apresentação Digital, empresa de design de slides corporativos." },
  { name: "Sem nome", prompt: "Quero um site para uma clínica de fisioterapia focada em reabilitação esportiva." },
  {
    name: "Com contato",
    prompt:
      "Site para a Ótica Clara. Telefone (21) 3333-4444, e-mail contato@oticaclara.com.br, ficamos na Rua das Acácias, 45. Vendemos óculos de grau e solar.",
  },
  {
    name: "Com depoimentos reais",
    prompt:
      'Site para a Dental Sorriso. Depoimento real da cliente Marina: "Atendimento excelente, saí sem dor." Serviços: limpeza, clareamento e implante.',
  },
  { name: "Sem depoimentos", prompt: "Site para a marcenaria Nó de Pinho, móveis planejados sob medida." },
  { name: "Com preço", prompt: "Site do curso Método Fluente de inglês online, 12 módulos, valor R$ 497." },
  { name: "Sem preço", prompt: "Site para o estúdio de pilates Equilíbrio, aulas em grupo e individuais." },
  {
    name: "Restrições fortes",
    prompt:
      "Quero um site para a padaria Pão da Serra. Não use depoimentos, não invente preços e não coloque números de clientes.",
  },
  {
    name: "Preferência visual",
    prompt: "Site para a joalheria Lumen, estilo minimalista, fundo escuro, tipografia serifada e sensação de luxo discreto.",
  },
  {
    name: "Instrução + fato na mesma frase",
    prompt: "Crie um site para a Torque Garage, uma oficina especializada em manutenção preventiva em Niterói.",
  },
];

function run(c: Case) {
  const raw = interpretUserPrompt(c.prompt, c.session ?? "");
  const { clean, context } = sanitizeSemanticContext(raw);
  const firewall = buildGenerationInput(clean, context);
  const ledger = buildProvenanceLedger({ clean, ctx: context, firewall, sessionContext: c.session ?? "" });
  return { clean, context, firewall, ledger };
}

/** Site "limpo": copy derivada, sem fatos inventados e sem vazamento. */
function cleanSite(brand: string, services: string[]): string {
  const items = services.slice(0, 4).map((s) => `<li>${s}</li>`).join("");
  return `<!doctype html><html lang="pt-BR"><head><title>${brand}</title><meta name="description" content="${brand} — atendimento próximo e cuidadoso."></head><body>
    <header><h1>${brand}</h1><p>Um jeito mais próximo de cuidar de você.</p><a href="#contato">Falar agora</a></header>
    <section><h2>Como trabalhamos</h2><ul>${items}</ul></section>
    <section id="contato"><h2>Vamos conversar</h2><p>Envie uma mensagem e retornamos em seguida.</p></section>
  </body></html>`;
}

describe("Benchmark final — 20 prompts", () => {
  const scores: number[] = [];

  for (const c of BENCHMARK) {
    it(`${c.name}: gera contexto íntegro e site limpo é aprovado`, () => {
      const { clean, context, firewall, ledger } = run(c);
      const brand = clean.brandName ?? "Projeto";
      const html = cleanSite(brand, clean.services.length ? clean.services : ["Atendimento sob medida"]);
      const report = auditGenerationFidelity({ html, ctx: context, clean, firewall, ledger });
      const result = evaluateGenerationIntegrity({ html, report, ledger, rawPrompt: c.prompt });

      scores.push(result.scores.overallIntegrityScore);
      // não inventou fato algum
      expect(result.checklist.unknown_factual_claims).toBe(0);
      expect(result.checklist.internal_metadata_leak).toBe(0);
      expect(result.checklist.raw_prompt_leak).toBe(0);
      expect(result.checklist.brand_integrity).toBe("pass");
      expect(result.scores.overallIntegrityScore).toBeGreaterThanOrEqual(70);
      // identidade: quando há marca, ela aparece inteira
      if (clean.brandName) expect(html).toContain(clean.brandName);
    });

    it(`${c.name}: prompt bruto não é fonte de copy`, () => {
      const { ledger } = run(c);
      const residual = redactRawPromptForGeneration(c.prompt);
      expect(residual.toLowerCase()).not.toContain("quero criar um site");
      expect(residual.toLowerCase()).not.toContain("crie um site");
      // fatos permanecem disponíveis como evidência
      if (ledger.brandName) expect(hasEvidence(ledger, ledger.brandName)).toBe(true);
    });
  }

  it("resumo do benchmark", () => {
    expect(scores.length).toBe(BENCHMARK.length);
    const min = Math.min(...scores);
    const max = Math.max(...scores);
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    console.log(`[benchmark] média=${avg} min=${min} max=${max}`);
    expect(min).toBeGreaterThanOrEqual(70);
  });
});

describe("Modo demonstração — prompt simples é preenchido com dados fictícios", () => {
  it("não bloqueia dados de exemplo quando o pedido é simples", () => {
    const c = { name: "curto", prompt: "cria um site de barbearia" };
    const { clean, context, firewall, ledger } = run(c);
    expect(context.demoContent).toBe(true);
    const html =
      "<!doctype html><html><head><title>Barbearia</title></head><body><h1>Barbearia</h1><p>R$ 89,90 por sessão</p><p>(11) 98888-7777</p><blockquote>\u201cAtendimento impecável, saio sempre satisfeito com o corte e a barba feita.\u201d — Rafael Duarte</blockquote></body></html>";
    const report = auditGenerationFidelity({ html, ctx: context, clean, firewall, ledger });
    const result = evaluateGenerationIntegrity({ html, report, ledger, rawPrompt: c.prompt });
    expect(result.checklist.unknown_factual_claims).toBe(0);
  });
});

describe("Teste de alucinação — usuário proíbe invenção", () => {
  const hallucinated = [
    "<p>Atendemos há 20 anos no mercado</p>",
    "<p>Mais de 3.000 clientes atendidos</p>",
    "<p>R$ 89,90 por sessão</p>",
    "<p>(11) 98888-7777</p>",
    "<p>Rua Sete de Setembro, 300</p>",
    "<p>Nota 4,9 de 5 em avaliações</p>",
    "<p>30% de desconto nesta semana</p>",
    "<p>Certificado ISO 9001</p>",
    "<p>Aumento de 40% nos resultados</p>",
    "<p>Garantia de 90 dias</p>",
  ];

  for (const frag of hallucinated) {
    it(`bloqueia: ${frag.replace(/<[^>]+>/g, "")}`, () => {
      const c = {
        name: "curto",
        prompt:
          "Quero um site para a pizzaria Forno di Napoli, pizzaria napoletana artesanal para famílias do bairro, com massa de fermentação natural, forno a lenha, delivery próprio e atendimento no salão. Não invente dados: nada de preço, telefone, endereço, avaliação ou depoimento que eu não tenha enviado.",
      };
      const { clean, context, firewall, ledger } = run(c);
      const html = `<!doctype html><html><head><title>Pizzaria</title></head><body><h1>Pizzaria</h1>${frag}</body></html>`;
      const report = auditGenerationFidelity({ html, ctx: context, clean, firewall, ledger });
      const result = evaluateGenerationIntegrity({ html, report, ledger, rawPrompt: c.prompt });
      expect(result.checklist.unknown_factual_claims).toBeGreaterThan(0);
      expect(result.approved).toBe(false);
    });
  }
});

describe("Teste de criatividade — linguagem nova é permitida", () => {
  const creative = [
    "<h1>Cuidado próximo para o seu carro</h1>",
    "<h2>Um atendimento mais direto, pensado para você</h2>",
    "<p>A gente resolve sem enrolação e devolve seu tempo.</p>",
    "<a href='#contato'>Quero agendar</a>",
    "<h2>Do diagnóstico à entrega, sem surpresa</h2>",
  ];

  it("copy derivada não é bloqueada", () => {
    const c = BENCHMARK[1]!;
    const { clean, context, firewall, ledger } = run(c);
    const html = `<!doctype html><html><head><title>Torque Garage</title></head><body><h1>Torque Garage</h1>${creative.join("")}</body></html>`;
    const report = auditGenerationFidelity({ html, ctx: context, clean, firewall, ledger });
    const result = evaluateGenerationIntegrity({ html, report, ledger, rawPrompt: c.prompt });
    expect(result.checklist.unknown_factual_claims).toBe(0);
    expect(result.checklist.semantic_leakage).toBe(false);
  });
});
