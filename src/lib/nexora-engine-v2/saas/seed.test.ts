import { describe, it, expect } from "vitest";
import { generateSaasSeeds } from "./seed";
import { parseRequirements } from "../structure";
import { renderAppV2 } from "../apps";

const req = parseRequirements("SaaS com Pacientes (nome, email, telefone, status: Ativo/Inativo) e Consultas (paciente, valor, quantidade, etapa: Agendada/Realizada/Cancelada). Total = valor * quantidade");

describe("dados de demonstração do SaaS", () => {
  it("4 registros por cadastro, marcados como exemplo", () => {
    const s = generateSaasSeeds(req.entities);
    for (const en of req.entities) { expect(s[en.slug]).toHaveLength(4); expect(s[en.slug]!.every((x) => x._seed === true)).toBe(true); }
  });
  it("valor em dinheiro é número puro e status usa só as opções do pedido", () => {
    const s = generateSaasSeeds(req.entities);
    for (const en of req.entities) for (const f of en.fields) {
      if (f.type === "money") expect(typeof s[en.slug]![0]![f.name]).toBe("number");
      if (f.type === "status" && f.options?.length) { const vals = new Set(s[en.slug]!.map((x) => x[f.name])); expect([...vals].every((v) => f.options!.includes(String(v)))).toBe(true); expect(vals.size).toBe(Math.min(4, f.options!.length)); }
    }
  });
  it("datas espalhadas em 2 semanas para gráficos e variação", () => {
    const ages = generateSaasSeeds(req.entities)[req.entities[0]!.slug]!.map((x) => x._age);
    expect(ages).toEqual([20, 11, 4, 1]);
  });
  it("app gerado leva os exemplos no HTML", () => {
    const html = renderAppV2({ kind: "saas", brand: "Clin", items: [], wa: "", structure: req });
    const d = JSON.parse(html.match(/id="nx-data">([\s\S]*?)<\/script>/)![1]!.replace(/\\u003c/g, "<"));
    expect(Object.keys(d.seeds)).toEqual(req.entities.map((e) => e.slug));
  });
});
