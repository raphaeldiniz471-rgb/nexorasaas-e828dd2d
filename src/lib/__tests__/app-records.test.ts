import { describe, it, expect } from "vitest";
import { cleanRow, ownerMayReadClients, recordsRequest, recordTable } from "@/lib/app-records";
import { prefixFor } from "@/lib/nexora-engine-v2/orchestrator";
import { slugify } from "@/lib/nexora-engine-v2/structure";

const P = "902d802c-c02a-4ee5-8d01-47ba403deda7";

describe("cadastros reais dos SaaS compilados (etapa 5)", () => {
  it("dados privados por padrão, só leitura explicitamente pedida libera consulta do dono", () => {
    expect(ownerMayReadClients("SaaS de projetos. Dono e clientes com painel.")).toBe(false);
    expect(ownerMayReadClients("O dono pode ver todos os registros dos clientes.")).toBe(true);
    expect(ownerMayReadClients("O dono não pode ver os dados dos clientes.")).toBe(false);
    expect(ownerMayReadClients("O dono pode ver os dados dos clientes?")).toBe(false);
    expect(ownerMayReadClients("Se o dono pode ver os dados dos clientes, avisar.")).toBe(false);
    expect(recordsRequest.safeParse({ a: "inspect", p: P, e: ["projetos"] }).success).toBe(true);
    expect(recordsRequest.safeParse({ a: "put", p: P, e: "projetos", id: P, row: {}, scope: "clients" }).success).toBe(false);
  });
  it("a tabela é derivada do projeto, igual à criada pelo executor seguro", () => {
    expect(recordTable(P, "oportunidades")).toBe(`${prefixFor(P)}_${slugify("oportunidades")}`);
    expect(recordTable(P, "oportunidades")).toBe("sx_v2902d802cc0_oportunidades");
  });

  it("o cliente não escolhe dono, id nem data de criação da linha", () => {
    expect(cleanRow({ user_id: "outro", id: "x", created_at: "2000-01-01", nome: "Ana" })).toEqual({ nome: "Ana" });
  });

  it("campo vazio vira nulo para não quebrar data ou número", () => {
    expect(cleanRow({ previsao: "", nota: "  ", valor: 0 })).toEqual({ previsao: null, nota: null, valor: 0 });
  });

  it("recusa nomes de coluna ou cadastro fora do padrão e objetos aninhados", () => {
    const ok = { a: "put", p: P, e: "oportunidades", id: P, row: { titulo: "A" } };
    expect(recordsRequest.safeParse(ok).success).toBe(true);
    expect(recordsRequest.safeParse({ ...ok, e: "x; drop table" }).success).toBe(false);
    expect(recordsRequest.safeParse({ ...ok, row: { "titulo\"": "A" } }).success).toBe(false);
    expect(recordsRequest.safeParse({ ...ok, row: { titulo: { $ne: 1 } } }).success).toBe(false);
    expect(recordsRequest.safeParse({ ...ok, id: "1" }).success).toBe(false);
    expect(recordsRequest.safeParse({ ...ok, extra: 1 }).success).toBe(false);
  });
});
