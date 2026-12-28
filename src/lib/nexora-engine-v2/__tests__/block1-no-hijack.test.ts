import { describe, it, expect } from "vitest";
import { extractDeclaredTabs } from "../prompt-tabs";
import { isModularAppPrompt } from "../app-modular";
import { runEngineV2 } from "../index";

const HOSP = "Crie um aplicativo de clínica com cores brancas e vermelhas, remédios disponíveis em uma aba e outra apresentação aonde ela fala da história, uma outra aba planos hospitalares com valores e outra perfil onde eu entro ou crio conta";

describe("Bloco 1: sem sequestro para rotina", () => {
  it("lê abas escritas em texto corrido", () => {
    expect(extractDeclaredTabs(HOSP).map((t) => t.title)).toEqual(["Remédios", "Apresentação", "Planos", "Perfil"]);
  });
  it("app desconhecido sem pedir rotina não vira app de hábitos", () => {
    expect(isModularAppPrompt("Crie um aplicativo para apresentar minha galeria de arte")).toBe(false);
    const r = runEngineV2({ prompt: "Crie um aplicativo para apresentar minha galeria de arte" });
    expect(r.ok && r.stages).toContain("app:screens");
  });
  it("rotina pedida explicitamente continua no molde modular", () => {
    expect(isModularAppPrompt("Crie um aplicativo de rotina de treino com checklist")).toBe(true);
  });
  it("app hospitalar nasce com as abas do prompt", () => {
    const r = runEngineV2({ prompt: HOSP });
    expect(r.ok && r.stages).toContain("app:tabs");
    if (r.ok) for (const t of ["Remédios", "Apresentação", "Planos", "Perfil"]) expect(r.html).toContain(`>${t}</button>`);
  });
});
