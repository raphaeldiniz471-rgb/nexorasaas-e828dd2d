import { describe, expect, it } from "vitest";
import { ownerOnlyScreens } from "./audience";
import { compileSemanticApp } from "./visual-compiler";
import { nativeSemanticPlan } from "./semantic-contract";
import { parseRequirements } from "../structure";

const base = "Clínica Horizonte. Pacientes (Nome, E-mail, Telefone). Agendamentos (Título, Data e hora, Status).";
const compile = (prompt: string) => {
  const plan = nativeSemanticPlan(parseRequirements(prompt));
  const html = compileSemanticApp({ brand: "Clínica Horizonte", prompt, plan });
  if (!html) throw new Error("Compilação inválida");
  return { plan, html };
};
const data = (html: string) => {
  const json = /<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/.exec(html)?.[1];
  if (!json) throw new Error("Manifesto ausente");
  return JSON.parse(json) as { runtimeScreens: Array<{ id: string; label: string; path: string; kind: string; aud?: string }> };
};

describe("telas por papel (dono x cliente)", () => {
  it("sem restrição escrita, nenhuma tela do pedido é exclusiva do dono — nem 'Admin' no nome", () => {
    const { plan } = compile(base);
    expect(ownerOnlyScreens(plan.semantic.screens, base).size).toBe(0);
    const admin = plan.semantic.screens.map((s) => s.kind === "list" ? { ...s, label: "Painel Admin" } : s);
    expect(ownerOnlyScreens(admin, base).size).toBe(0);
  });
  it("'só o dono' na frase que cita a tela reserva a tela, o formulário dela e some do menu do cliente", () => {
    const prompt = base + " A tela Agendamentos é só para o dono.";
    const { html } = compile(prompt);
    const owner = data(html).runtimeScreens.filter((s) => s.aud === "owner");
    expect(owner.map((s) => s.label)).toEqual(expect.arrayContaining(["Agendamentos", "Contas"]));
    expect(owner.some((s) => s.kind === "form")).toBe(true);
    expect(owner.some((s) => s.label === "Pacientes")).toBe(false);
    expect(html).toMatch(/<a class="nx-nav"[^>]*aria-label="Agendamentos" data-nx-aud="owner"/);
    expect(html).not.toMatch(/<a class="nx-nav"[^>]*aria-label="Pacientes" data-nx-aud="owner"/);
  });
  it("todo app com acesso ganha a lista de contas só do dono, e quem entra nunca cai numa tela do dono", () => {
    const prompt = base + " Apenas o administrador acessa Pacientes. Somente o dono vê Agendamentos.";
    const { html } = compile(prompt);
    const screens = data(html).runtimeScreens, accounts = screens.find((s) => s.id.startsWith("nx-accounts"));
    if (!accounts) throw new Error("Contas ausente");
    expect(accounts.aud).toBe("owner");
    expect(html).toContain(`id="s-${accounts.id}" class="nx-screen nx-ws nx-enterprise`);
    expect(html).toContain("data-nx-accounts-list");
    const next = /data-nx-login>|href="#s-([^"]+)" data-nx-login/.exec(html);
    const target = next?.[1] ? screens.find((s) => s.id === next[1]) : null;
    expect(target?.aud).toBeUndefined();
  });
});
