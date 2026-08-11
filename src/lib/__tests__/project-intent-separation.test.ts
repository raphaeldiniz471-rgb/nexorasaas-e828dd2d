import { describe, expect, it } from "bun:test";
import { classifyProjectIntent, requiresDiscoveryInterview } from "../project-intent-classifier";

describe("NEXORA — SEPARAÇÃO DEFINITIVA (Tests)", () => {
  it("TESTE 1: 'Crie um aplicativo de lista de tarefas' -> Entrevista NÃO", () => {
    const prompt = "Crie um aplicativo de lista de tarefas";
    expect(classifyProjectIntent(prompt)).toBe("application");
    expect(requiresDiscoveryInterview(prompt)).toBe(false);
  });

  it("TESTE 2: 'Crie um SaaS de gerenciamento de clientes' -> Entrevista SIM", () => {
    const prompt = "Crie um SaaS de gerenciamento de clientes";
    expect(classifyProjectIntent(prompt)).toBe("saas");
    expect(requiresDiscoveryInterview(prompt)).toBe(true);
  });

  it("TESTE 3: 'Crie um site institucional para uma clínica' -> fluxo atual (Website)", () => {
    const prompt = "Crie um site institucional para uma clínica";
    expect(classifyProjectIntent(prompt)).toBe("website");
  });

  it("TESTE 4: Prompt detalhado de aplicativo -> Entrevista NÃO, Intent APPLICATION", () => {
    const prompt = `Crie um aplicativo web chamado TaskFlow.
O aplicativo deve permitir que usuários criem, editem, concluam e excluam tarefas.
Deve possuir login, dashboard, filtros, banco de dados real e isolamento das tarefas por usuário.
Interface responsiva para celular e desktop.`;
    expect(classifyProjectIntent(prompt)).toBe("application");
    expect(requiresDiscoveryInterview(prompt)).toBe(false);
  });
  
  it("Não confunde aplicativo com SaaS", () => {
     expect(classifyProjectIntent("Quero um aplicativo mobile para controlar minhas finanças")).toBe("application");
     expect(classifyProjectIntent("Crie um SaaS de finanças")).toBe("saas");
  });
});
