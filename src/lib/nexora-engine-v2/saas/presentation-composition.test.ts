import { describe, expect, it } from "vitest";
import { presentationComposition } from "./presentation";
import { nativeSemanticPlan } from "./semantic-contract";
import { parseRequirements } from "../structure";
import { JSDOM } from "jsdom";
import { compileSemanticApp, auditCompiledApp } from "./visual-compiler";

const planOf = (prompt: string) => nativeSemanticPlan(parseRequirements(prompt), prompt);
describe("Direção nativa da vitrine", () => {
  it("prioriza a direção explícita do dono sobre o Gemini", () => {
    const p = "Pedidos (Nome, Status: Aberto/Pago/Entregue).\nApresentação: catálogo";
    const plan = planOf(p);
    expect(presentationComposition(p, plan.requirements, plan.semantic.screens, "operational").direction).toBe("catalogue");
  });
  it("destaca o processo somente quando existe andamento real", () => {
    const p = "Pedidos (Nome, Status: Aberto/Pago/Entregue).", plan = planOf(p);
    const result = presentationComposition(p, plan.requirements, plan.semantic.screens);
    expect(result.direction).toBe("operational");
    expect(result.sections[0]).toBe("how");
  });
  it("não trata formato ou resolução como andamento", () => {
    const p = "Vídeos (Título, Resolução: HD/Full HD/4K).", plan = planOf(p);
    expect(presentationComposition(p, plan.requirements, plan.semantic.screens).direction).toBe("catalogue");
  });
  it("recua da direção analítica quando não existem indicadores", () => {
    const p = "Clientes (Nome, Telefone).", plan = planOf(p);
    plan.requirements.dash = [];
    const result = presentationComposition(p, plan.requirements, plan.semantic.screens, "analytical");
    expect(result.direction).toBe("catalogue");
    expect(result.metrics).toEqual([]);
  });
  it("inclui apenas indicadores de módulos públicos reais", () => {
    const p = "Produtos (Nome, Valor R$).", plan = planOf(p);
    const entity = plan.requirements.entities[0];
    if (!entity) throw new Error("Cadastro ausente");
    plan.requirements.dash = [{ kind: "sum_money", entity: entity.slug, title: "Valor dos produtos" }];
    const result = presentationComposition(p, plan.requirements, plan.semantic.screens, "analytical");
    expect(result.direction).toBe("analytical");
    expect(result.sections[0]).toBe("metrics");
    expect(result.metrics.map((d) => d.title)).toEqual(["Valor dos produtos"]);
    const hidden = plan.semantic.screens.map((s) => ({ ...s, audience: "owner" as const }));
    expect(presentationComposition(p, plan.requirements, hidden, "analytical").metrics).toEqual([]);
  });
  it("compila direções com ordens distintas sem mudar dados ou runtime", () => {
    const p = "Pedidos (Nome, Valor R$, Status: Aberto/Pago/Entregue).";
    const orders: string[][] = [];
    const data: string[] = [], runtime: string[] = [];
    for (const direction of ["operacional", "indicadores", "catálogo"]) {
      const prompt = p + "\nApresentação: " + direction, plan = planOf(prompt);
      plan.requirements.dash = [{ entity: "pedidos", kind: "sum_money", title: "Valor dos pedidos" }];
      const html = compileSemanticApp({ brand: "Central", prompt, plan });
      if (!html) throw new Error("Compilação recusada");
      expect(auditCompiledApp(html, plan, prompt)).toEqual([]);
      const doc = new JSDOM(html).window.document;
      const page = doc.querySelector(".nx-commercial .nx-wrap");
      orders.push(Array.from(page?.children ?? []).filter((el) => el.tagName === "SECTION").map((el) => el.querySelector("h2")?.textContent ?? ""));
      data.push(doc.querySelector("#nx-data")?.textContent ?? "");
      runtime.push(doc.querySelector("#nx-runtime")?.textContent ?? "");
    }
    expect(orders[0]?.[0]).toBe("Como funciona");
    expect(orders[1]?.[0]).toBe("Indicadores dos seus registros");
    expect(orders[2]?.[0]).not.toBe("Como funciona");
    expect(new Set(runtime).size).toBe(1);
    expect(new Set(data.map((raw) => JSON.stringify(JSON.parse(raw).ent))).size).toBe(1);
  });
});