import { describe, expect, it } from "vitest";
import { validateChapterDraft, validateEditorialPlan } from "../editorial";
import { understand } from "../brain";
import type { Chapter } from "../model";

const quote = "A fotossíntese utiliza a energia da luz para produzir compostos orgânicos a partir de dióxido de carbono e água.";
const material = JSON.stringify({ sections: [{ key: "r1:processo", title: "Fotossíntese", ref: "r1", parts: [{ heading: "Processo", text: quote }] }] });
const chapter: Chapter = { id: "c1", title: "Fotossíntese", objective: "Entender o processo", outline: ["r1:processo"], intro: "", sections: [], summary: "", visuals: [], images: [], referenceIds: ["r1"], status: "planned" };
const section = { heading: "Processo biológico", body: quote.repeat(4), evidence: [{ ref: "r1", quote }] };
const draft = { intro: "Introdução ao processo de fotossíntese.", sections: [section, { ...section, heading: "Aplicações" }], summary: "Integração de estrutura e função no processo." };

describe("contrato editorial do documento", () => {
  it("o Gemini deve definir o documento, os critérios e a organização", () => {
    const plan = validateEditorialPlan({ definition: "Resumo do processo de fotossíntese.", qualityCriteria: ["Conceito explicado", "Fontes registradas", "Sequência coerente"], organization: "Estrutura, função e integração do processo.", subtitle: "Resumo didático", objective: "Compreender fotossíntese", chapters: [{ title: "Fotossíntese", objective: "Compreender o processo", sourceKeys: ["r1:processo"], outline: ["Conceito", "Processo"] }] }, material, understand("Crie um resumo sobre fotossíntese"));
    expect(plan.definition).toContain("fotossíntese");
    expect(plan.qualityCriteria).toHaveLength(3);
    expect(plan.chapters[0]?.sourceKeys).toEqual(["r1:processo"]);
  });
  it("aceita citação que existe exatamente na fonte fornecida", () => {
    expect(validateChapterDraft(draft, chapter, material).sections[0]?.evidence[0]?.ref).toBe("r1");
  });
  it("recusa fonte ou trecho inventado", () => {
    expect(() => validateChapterDraft({ ...draft, sections: [{ ...section, evidence: [{ ref: "r9", quote }] }, section] }, chapter, material)).toThrow("Citação");
  });
  it("recusa estatística numérica sem respaldo", () => {
    expect(() => validateChapterDraft({ ...draft, sections: [{ ...section, body: `${section.body} A taxa chega a 99%.` }, section] }, chapter, material)).toThrow("numérico");
  });
  it("exemplos inventados precisam estar identificados como hipotéticos", () => {
    expect(() => validateChapterDraft({ ...draft, sections: [{ ...section, example: "Um cliente melhorou seus resultados." }, section] }, chapter, material)).toThrow("hipotético");
  });
  it("relatório não ganha exercícios forçados, mas pedido explícito continua atendido", () => {
    expect(understand("Crie um relatório sobre fotossíntese").wantsExercises).toBe(false);
    expect(understand("Crie um relatório com exercícios sobre fotossíntese").wantsExercises).toBe(true);
    expect(understand("Crie uma apostila sem exercícios sobre fotossíntese").wantsExercises).toBe(false);
  });
});