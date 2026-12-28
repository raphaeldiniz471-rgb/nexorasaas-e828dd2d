import { describe, it, expect } from "vitest";
import { parseRequirements } from "../structure";
import { renderAppV2 } from "../apps";
import { applySaasPlan } from "./apply-plan";

const req = parseRequirements("SaaS Clin com Pacientes (nome, email, telefone, status: Ativo/Inativo) e Consultas (paciente, valor, etapa: Agendada/Realizada/Cancelada)");
const dataOf = (html: string) => JSON.parse(html.match(/id="nx-data">([\s\S]*?)<\/script>/)![1]!.replace(/\\u003c/g, "<")) as Record<string, unknown>;

describe("SaaS nasce sem dados de demonstração", () => {
  it("app gerado não leva registros fictícios", () => {
    const html = renderAppV2({ kind: "saas", brand: "Clin", items: [], wa: "", structure: req });
    expect(dataOf(html)).not.toHaveProperty("seeds");
    expect(html).not.toMatch(/Camila Nogueira|Grupo Horizonte|@exemplo\.com|"Exemplo 1"|Exemplo: /);
  });
  it("replanejar um app antigo remove os exemplos guardados", () => {
    const html = renderAppV2({ kind: "saas", brand: "Clin", items: [], wa: "", structure: req });
    const legacy = html.replace(/(id="nx-data">)\{/, '$1{"seeds":{"pacientes":[{"_seed":true,"nome":"Camila Nogueira"}]},');
    expect(dataOf(legacy)).toHaveProperty("seeds");
    const out = applySaasPlan(legacy, req)!;
    expect(dataOf(out)).not.toHaveProperty("seeds");
    expect(out).not.toContain("Camila Nogueira");
  });
});
