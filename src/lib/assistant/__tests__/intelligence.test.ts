import { describe, it, expect } from "vitest";
import { routeRequest } from "@/lib/assistant/router.server";
import { classifySource } from "@/lib/assistant/research.server";
import { rankDocs, type KnowledgeDoc } from "@/lib/assistant/knowledge.server";

describe("Intelligence Router", () => {
  it("responde direto perguntas simples, sem pesquisa", () => {
    const r = routeRequest("Qual é a capital do Brasil?");
    expect(r.needsResearch).toBe(false);
    expect(r.allowActions).toBe(false);
  });

  it("ativa pesquisa para informação recente", () => {
    const r = routeRequest("Qual a cotação atual do dólar?");
    expect(r.needsResearch).toBe(true);
    expect(r.queries.length).toBeGreaterThan(0);
    expect(r.mode).toBe("pesquisa");
  });

  it("detecta execução de ação real", () => {
    const r = routeRequest("Crie uma tarefa para revisar o contrato amanhã");
    expect(r.allowActions).toBe(true);
    expect(r.mode).toBe("execucao");
  });

  it("usa base de conhecimento da Nexora sem pesquisa externa", () => {
    const r = routeRequest("Como funcionam os créditos da Nexora?");
    expect(r.needsNexoraKb).toBe(true);
    expect(r.needsResearch).toBe(false);
  });

  it("classifica modos professor, análise e programação", () => {
    expect(routeRequest("Me ensine estatística do zero").mode).toBe("professor");
    expect(routeRequest("Analise estes dados de vendas").mode).toBe("analise");
    expect(routeRequest("Tem um bug no meu código typescript").mode).toBe("programacao");
  });
});

describe("Hierarquia de confiança", () => {
  it("prioriza fontes oficiais e penaliza conteúdo social", () => {
    expect(classifySource("bcb.gov.br")).toBe(1);
    expect(classifySource("usp.br")).toBe(2);
    expect(classifySource("reuters.com")).toBe(3);
    expect(classifySource("loja-qualquer.com")).toBe(4);
    expect(classifySource("reddit.com")).toBe(5);
  });
});

describe("Knowledge Base", () => {
  const docs: KnowledgeDoc[] = [
    { id: "1", title: "Créditos", content: "saldo de créditos e limites", category: "nexora", tags: ["creditos"], source: null, version: 1, updated_at: "" },
    { id: "2", title: "Publicação", content: "domínio personalizado", category: "nexora", tags: ["dominio"], source: null, version: 1, updated_at: "" },
  ];
  it("encontra o documento relevante", () => {
    const out = rankDocs(docs, "como funcionam os creditos");
    expect(out[0]?.id).toBe("1");
  });
});
