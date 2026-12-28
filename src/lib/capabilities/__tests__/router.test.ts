import { describe, expect, it } from "vitest";
import { routeCapability } from "../router";

describe("Nexora Capability Router", () => {
  it("executa landing page no Criador de Projetos", () => {
    expect(routeCapability({ text: "Crie uma landing page para uma barbearia", area: "project_builder" }).decision).toBe("executar");
  });
  it("imagem no Criador de Projetos vai para Criativos", () => {
    const r = routeCapability({ text: "Crie uma imagem de um carro esportivo", area: "project_builder", isOwner: true });
    expect(r.decision).toBe("outra_area");
    expect(r.message).toContain("Criador de Criativos");
    expect(r.actions[0].to).toContain("creatives");
  });
  it("imagem para usuário comum é explicada como indisponível", () => {
    expect(routeCapability({ text: "gere uma imagem de um carro", area: "project_builder" }).decision).toBe("indisponivel");
  });
  it("colocar imagem no site continua sendo edição", () => {
    expect(routeCapability({ text: "Agora coloque uma imagem de um barbeiro no site", area: "project_builder", hasProject: true }).decision).toBe("executar");
  });
  it("videogame não existe", () => {
    const r = routeCapability({ text: "Controle meu videogame", area: "assistant" });
    expect(r.decision).toBe("inexistente");
    expect(r.message).toContain("não está disponível na Nexora");
  });
  it("análise avançada exige nível", () => {
    const r = routeCapability({ text: "Faça uma análise avançada do meu desempenho", area: "assistant", level: "simple" });
    expect(r.decision).toBe("outro_plano");
    expect(r.actions[0].to).toBe("/planos");
    expect(routeCapability({ text: "Faça uma análise avançada do meu desempenho", area: "assistant", level: "plus" }).decision).toBe("executar");
  });
  it("insistência gera resposta curta", () => {
    const first = routeCapability({ text: "Crie uma imagem de um carro", area: "project_builder", isOwner: true });
    const again = routeCapability({ text: "Mas cria a imagem aqui", area: "project_builder", isOwner: true, history: [first.message!] });
    expect(again.message!.length).toBeLessThan(first.message!.length);
  });
  it("site sem nome pede informação", () => {
    const r = routeCapability({ text: "Crie um site para minha empresa", area: "project_builder" });
    expect(r.decision).toBe("falta_info");
  });
  it("perguntas comuns seguem no Assistente", () => {
    expect(routeCapability({ text: "qual a capital da França?", area: "assistant" }).decision).toBe("executar");
    expect(routeCapability({ text: "faça uma apostila sobre o Brasil em pdf", area: "assistant" }).decision).toBe("executar");
    expect(routeCapability({ text: "quero estudar para o ENEM", area: "assistant" }).decision).toBe("executar");
  });
  it("estudos no Criador de Projetos vão para o Assistente", () => {
    expect(routeCapability({ text: "quero estudar para o ENEM", area: "project_builder" }).decision).toBe("outra_area");
  });
  it("integração cURL exige Plus e só executa no Assistente", () => {
    const text = "curl -X POST https://api.example.com/messages";
    expect(routeCapability({ text, area: "assistant", level: "medium" }).decision).toBe("outro_plano");
    expect(routeCapability({ text, area: "assistant", level: "plus" })).toMatchObject({ decision: "executar", capabilityId: "http_integration" });
    expect(routeCapability({ text, area: "project_builder", level: "plus" }).decision).toBe("outra_area");
  });
});
