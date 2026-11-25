import { describe, expect, it } from "vitest";
import { understand } from "../brain";
import { auditDocument } from "../quality";
import { buildPdf, planPages, renderDocumentPages } from "../render.server";
import { buildMindMap } from "../engines.server";
import type { DocumentModel } from "../model";

const body = "Explicação detalhada do processo histórico com causas, contexto e consequências para o estudante compreender. ".repeat(6);

function model(): DocumentModel {
  const spec = understand("Crie uma apostila completa sobre História do Brasil para o ensino médio.");
  const m: DocumentModel = {
    metadata: { title: "História do Brasil", subtitle: "Apostila", objective: "Compreender a formação do Brasil.", audience: spec.audience, level: spec.level, createdAt: "" },
    spec,
    chapters: Array.from({ length: 8 }, (_, i) => ({
      id: `c${i + 1}`, title: `Capítulo ${i + 1} tema`, objective: "Objetivo", outline: ["a", "b"], intro: body,
      sections: [{ heading: `Seção ${i}-1`, body, example: "Exemplo concreto." }, { heading: `Seção ${i}-2`, body }],
      summary: "Resumo do capítulo.", visuals: i === 0 ? [{ kind: "timeline", title: "Linha", items: [{ label: "1500", text: "Chegada" }, { label: "1530", text: "Expedição" }, { label: "1534", text: "Capitanias" }] }] : [],
      images: [], referenceIds: ["r1"], status: "written",
    })),
    mindMap: null,
    exercises: Array.from({ length: 10 }, (_, i) => ({ id: `e${i}`, type: "discursiva", prompt: `Pergunta ${i}?`, answer: `Resposta ${i}.`, chapterId: "c1" })),
    references: [{ id: "r1", title: "Fonte", url: "https://pt.wikipedia.org", source: "Wikipédia" }],
    conclusion: "Conclusão.",
  };
  return m;
}

describe("Nexora Document Creation System", () => {
  it("entende o pedido", () => {
    const s = understand("Crie uma apostila completa sobre História do Brasil para o ensino médio.");
    expect(s.topic).toBe("História do Brasil");
    expect(s.level).toBe("medio");
    expect(s.kind).toBe("apostila");
    expect(s.wantsMindMap).toBe(false);
    expect(s.wantsImages).toBe(true);
  });

  it("inclui mapa mental somente quando o pedido é explícito", () => {
    expect(understand("Crie um PDF sobre genética").wantsMindMap).toBe(false);
    expect(understand("Crie uma apostila com mapa mental sobre genética").wantsMindMap).toBe(true);
    expect(understand("Crie um mapa mental sobre genética").wantsMindMap).toBe(true);
    expect(understand("Crie uma apostila sem mapa mental sobre genética").wantsMindMap).toBe(false);
  });

  it("planeja, renderiza e gera PDF válido multipágina sem links quebrados", () => {
    const m = model();
    expect(planPages(m).some((p) => p.type === "mapa")).toBe(false);
    const { pages } = renderDocumentPages(m, new Map());
    const pdf = buildPdf(pages, { title: m.metadata.title }, []);
    expect(atob(pdf.base64).startsWith("%PDF-1.4")).toBe(true);
    expect(pdf.pageCount).toBeGreaterThan(12);
    expect(pdf.brokenLinks).toBe(0);
    expect(auditDocument(m, pdf).ok).toBe(true);
  });

  it("usa estruturas editoriais diferentes conforme o tipo de PDF", () => {
    const didatico = model();
    const avaliacao = model();
    avaliacao.spec = understand("Crie um simulado de História do Brasil");
    const relatorio = model();
    relatorio.spec = understand("Crie um relatório sobre História do Brasil");
    expect(didatico.spec.composition).toBe("didatico");
    expect(avaliacao.spec.composition).toBe("avaliacao");
    expect(relatorio.spec.composition).toBe("analitico");
    expect(planPages(avaliacao).some((p) => p.type === "sumario")).toBe(false);
    expect(planPages(relatorio).find((p) => p.type === "apresentacao")?.label).toBe("Síntese executiva");
  });

  it("resumo sem sumário não deixa links internos quebrados", () => {
    const m = model();
    m.spec = understand("Crie um resumo sobre História do Brasil");
    const { pages } = renderDocumentPages(m, new Map());
    expect(buildPdf(pages, { title: m.metadata.title }, []).brokenLinks).toBe(0);
  });

  it("reaproveita capítulos inalterados (cache por fingerprint)", () => {
    const m = model();
    const first = renderDocumentPages(m, new Map());
    const second = renderDocumentPages(m, new Map(), first.chapterPages);
    expect(second.chapterPages.c2).toBe(first.chapterPages.c2);
  });

  it("auditoria aponta capítulo curto para correção", () => {
    const m = model();
    m.chapters[2].sections = [];
    const a = auditDocument(m);
    expect(a.ok).toBe(false);
    expect(a.issues.find((i) => i.code === "short_chapter")?.target).toBe("c3");
  });
});
