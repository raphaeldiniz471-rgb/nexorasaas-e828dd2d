import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan } from "./semantic-contract";
import { auditCompiledApp, compileSemanticApp } from "./visual-compiler";
import { editV2 } from "../editor";
import { SAAS_RUNTIME } from "./runtime";

/** Vitrine — Bloco 4: criação e edições em nichos diferentes, com o texto nativo (sem Gemini). */
const NICHES: Array<{ brand: string; prompt: string; target: string }> = [
  { brand: "PetCare", prompt: "SaaS de pet shop.\nTutores (Nome, Telefone).\nPets (Nome, Espécie, Tutor).\nBanhos (Pet, Data, Valor, Status: Marcado, Em atendimento, Pronto).", target: "Tutores" },
  { brand: "TransLog", prompt: "SaaS para transportadora.\nMotoristas (Nome, Telefone).\nVeículos (Placa, Modelo).\nFretes (Origem, Destino, Valor, Status: Aguardando, Em rota, Entregue).", target: "Motoristas" },
  { brand: "ImobPrime", prompt: "Sistema SaaS de gestão para imobiliária.\nImóveis (Endereço, Valor, Status: Disponível, Reservado, Vendido).\nVisitas (Imóvel, Data, Interessado).", target: "Visitas" },
  { brand: "FitClub", prompt: "SaaS para academia.\nAlunos (Nome, Telefone).\nMensalidades (Aluno, Valor, Vencimento, Status: Pendente, Paga, Atrasada).", target: "Alunos" },
  { brand: "LexDesk", prompt: "SaaS jurídico.\nClientes (Nome, Telefone).\nProcessos (Número, Cliente, Vara, Status: Em andamento, Suspenso, Encerrado).\nPrazos (Processo, Data, Descrição).", target: "Clientes" },
  { brand: "Sabor & Mesa", prompt: "SaaS para restaurante.\nMesas (Número, Lugares).\nComandas (Mesa, Total, Status: Aberta, Fechada, Paga).", target: "Mesas" },
];
const data = (h: string) => JSON.parse(/id="nx-data">([\s\S]*?)<\/script>/.exec(h)?.[1] ?? "null");
const doc = (h: string) => new JSDOM(h).window.document;
const hero = (h: string) => [doc(h).querySelector(".nx-commercial .nx-hero h2")?.textContent ?? "", doc(h).querySelector(".nx-commercial .nx-lead")?.textContent ?? ""];
const create = (n: (typeof NICHES)[number]) => {
  const parsed = parseRequirements(n.prompt), req = { ...parsed, tables: Object.fromEntries(parsed.entities.map((e) => [e.slug, `sx_v2abc_${e.slug}`])) };
  const plan = nativeSemanticPlan(req, n.prompt), html = compileSemanticApp({ brand: n.brand, prompt: n.prompt, plan });
  if (!html) throw new Error(`Compilação recusada: ${n.brand}`);
  return { html, plan };
};
const planOf = (h: string, plan: ReturnType<typeof create>["plan"]) => ({ semantic: data(h).semantic, requirements: { ...plan.requirements, entities: data(h).ent, routes: data(h).routes, dash: data(h).dash } });

describe.each(NICHES)("vitrine por nicho: $brand", (n) => {
  it("nasce auditada, com acesso real e semente salva", () => {
    const { html, plan } = create(n);
    expect(auditCompiledApp(html, plan, n.prompt)).toEqual([]);
    expect(html).toContain("data-nx-signup");
    expect(html).toContain('data-nx-mode="login"');
    expect(hero(html)[0]).not.toBe("");
    expect(Number.isSafeInteger(data(html).presentation.seed)).toBe(true);
  });

  it("campo novo, cor, tema e nome não trocam título, descrição, direção, chave nem tabelas", () => {
    const { html, plan } = create(n), before = data(html);
    let current = html;
    for (const ask of [`adicione o campo Observação em ${n.target}`, "deixe a cor principal #dc2626", before.tokens.mode === "dark" ? "deixe o tema claro" : "deixe o tema escuro", `adicione o campo Anotação interna em ${n.target}`]) {
      const r = editV2(current, ask);
      expect(r.changes.length, ask).toBeGreaterThan(0);
      current = r.html;
      expect(hero(current), ask).toEqual(hero(html));
      expect(data(current).presentation, ask).toEqual(before.presentation);
      expect(data(current).key).toBe(before.key);
      expect(data(current).tables).toEqual(before.tables);
      expect(doc(current).querySelector("#nx-runtime")?.textContent).toBe(SAAS_RUNTIME);
    }
    const renamed = editV2(current, "mude o nome do sistema para Central Nova");
    expect(renamed.renamedTo).toBe("Central Nova");
    expect(hero(renamed.html)).toEqual(hero(html));
    expect(data(renamed.html).presentation).toEqual(before.presentation);
    expect(auditCompiledApp(renamed.html, planOf(renamed.html, plan), n.prompt, data(renamed.html).tokens)).toEqual([]);
  });
});

describe("vitrine por nicho: variação entre produtos", () => {
  it("títulos nativos citam os cadastros de cada produto e não se repetem entre nichos", () => {
    const titles = NICHES.map((n) => hero(create(n).html)[0]);
    expect(new Set(titles).size).toBe(NICHES.length);
  });
});
