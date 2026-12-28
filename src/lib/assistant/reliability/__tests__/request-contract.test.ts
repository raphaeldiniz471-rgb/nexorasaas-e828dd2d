import { describe, expect, it } from "vitest";
import {
  buildRequestContract,
  contractClarification,
  detectFormat,
  validateAgainstContract,
} from "../request-contract";

const apostilaValida = (`APOSTILA — HISTÓRIA DO BRASIL

1. Brasil pré-colonial
Os povos originários já habitavam o território antes de 1500, com organização social própria.

2. Chegada dos portugueses
Em 1500 a expedição de Pedro Álvares Cabral chegou ao litoral da Bahia.

3. Brasil colonial
Capitanias hereditárias, economia do açúcar e trabalho escravizado marcaram o período colonial.

4. Independência
Em 1822 o Brasil rompeu politicamente com Portugal.

Exercícios
1) Explique o sistema de capitanias hereditárias.
2) Compare economia colonial e imperial.` + "\n\n5. Revisão histórica\nHistória do Brasil, contexto, causas, consequências e sujeitos históricos.".repeat(90));

const respostaDesconectada = `Lista das histórias de As Mil e Uma Noites: Aladim e a lâmpada maravilhosa, Ali Babá e os quarenta ladrões, Simbá, o marujo, e outras narrativas árabes reunidas na coletânea medieval, com o ciclo de contos narrados por Sherazade ao rei Shariar durante mil e uma noites consecutivas de contação.`;

describe("contrato do pedido", () => {
  it("interpreta intenção, tema e formato", () => {
    const c = buildRequestContract("Faça uma apostila de história do Brasil");
    expect(c.intent).toBe("criar_material_didatico");
    expect(c.requestedFormat).toBe("apostila");
    expect(c.topicTerms).toContain("historia");
    expect(c.topicTerms).toContain("brasil");
    expect(c.expectedOutput).toMatch(/material de estudo/);
  });

  it("detecta os formatos solicitados", () => {
    expect(detectFormat("me faça um resumo disso")).toBe("resumo");
    expect(detectFormat("monta uma tabela comparativa")).toBe("tabela");
    expect(detectFormat("escreva um código em python")).toBe("codigo");
    expect(detectFormat("crie 10 questões de química")).toBe("questoes");
    expect(detectFormat("qual a capital da França?")).toBe("livre");
  });

  it("resolve referências como isso usando o contexto", () => {
    const c = buildRequestContract("Faça uma apostila sobre isso", [
      { role: "user", text: "Quero estudar para uma prova de história do Brasil" },
      { role: "assistant", text: "Certo, posso ajudar." },
    ]);
    expect(c.topicFromContext).toBe(true);
    expect(c.topicTerms).toContain("historia");
    expect(c.requestedFormat).toBe("apostila");
  });

  it("captura restrições explícitas", () => {
    const c = buildRequestContract("Crie 5 questões de física sem fórmulas");
    expect(c.constraints.join(" ")).toMatch(/quantidade pedida: 5/);
    expect(c.constraints.join(" ")).toMatch(/não incluir: formulas/);
  });
});

describe("validador pós-geração", () => {
  it("aprova resposta fiel ao tema e ao formato", () => {
    const c = buildRequestContract("Faça uma apostila de história do Brasil");
    const v = validateAgainstContract(c, apostilaValida);
    expect(v.overallValid).toBe(true);
    expect(v.topicMatch).toBeGreaterThan(0.5);
  });

  it("bloqueia resposta semanticamente desconectada", () => {
    const c = buildRequestContract("Faça uma apostila de história do Brasil");
    const v = validateAgainstContract(c, respostaDesconectada);
    expect(v.overallValid).toBe(false);
    expect(v.failures.join(" ")).toMatch(/tema/);
  });

  it("bloqueia formato substituído", () => {
    const c = buildRequestContract("Monte uma tabela comparando Brasil e Portugal na colonização");
    const v = validateAgainstContract(c, "Brasil e Portugal tiveram relação colonial intensa durante séculos.");
    expect(v.overallValid).toBe(false);
    expect(v.failures.join(" ")).toMatch(/formato/);
  });

  it("aprova tabela real", () => {
    const c = buildRequestContract("Monte uma tabela comparando Brasil e Portugal na colonização");
    const v = validateAgainstContract(
      c,
      "| Aspecto | Brasil | Portugal |\n|---|---|---|\n| Papel na colonização | colônia | metrópole |",
    );
    expect(v.overallValid).toBe(true);
  });

  it("bloqueia criação respondida sem o conteúdo criado", () => {
    const c = buildRequestContract("Escreva um texto sobre reciclagem de plástico");
    const v = validateAgainstContract(c, "Claro, posso escrever sobre reciclagem de plástico.");
    expect(v.overallValid).toBe(false);
  });

  it("bloqueia resposta que ignora a referência do contexto", () => {
    const c = buildRequestContract("Faça um resumo sobre isso", [
      { role: "user", text: "Explique fotossíntese nas plantas" },
    ]);
    const v = validateAgainstContract(c, "Resumo: o mercado financeiro brasileiro fechou em alta segundo analistas.");
    expect(v.overallValid).toBe(false);
    expect(v.contextCoherence).toBe(0);
  });

  it("aceita admissão honesta de limitação", () => {
    const c = buildRequestContract("Faça uma apostila de história do Brasil");
    const v = validateAgainstContract(c, "Não consegui confirmar isso agora com segurança.");
    expect(v.overallValid).toBe(true);
  });

  it("aprova pergunta factual respondida no tema", () => {
    const c = buildRequestContract("Qual a capital da Austrália?");
    expect(validateAgainstContract(c, "A capital da Austrália é Canberra.").overallValid).toBe(true);
    expect(validateAgainstContract(c, "O Monte Everest tem 8.848 metros.").overallValid).toBe(false);
  });

  it("aprova questões numeradas e recusa texto solto", () => {
    const c = buildRequestContract("Crie 3 questões sobre tabela periódica");
    expect(
      validateAgainstContract(c, "1) O que é a tabela periódica?\n2) Cite dois metais alcalinos.\n3) Explique período e grupo.")
        .overallValid,
    ).toBe(true);
    expect(validateAgainstContract(c, "A tabela periódica organiza os elementos químicos por número atômico crescente e propriedades.").overallValid).toBe(false);
  });

  it("pede apenas o essencial quando tudo falha", () => {
    const c = buildRequestContract("Faça uma apostila de história do Brasil");
    expect(contractClarification(c)).toMatch(/apostila/);
  });
});
