import { describe, it, expect, vi } from "vitest";
import { buildUniversalIR } from "./ir/builder";
const mock = vi.hoisted(() => ({ stream: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ streamResponse: mock.stream, GatewayError: class extends Error { code = "test" } }));
import { requestUniversalSynthesis, synthesisJSONSchema } from "./universal/synthesis.server";
const ir = () => buildUniversalIR({ prompt: "Crie um SaaS para Nexus. Vendas (Nome, Valor, Data). Dashboard com gráficos.", brand: "Nexus" });
const output = () => ({ version: "nexora.synthesis.v1", warnings: [], screens: [{ id: "dashboard", root: "root", nodes: [
  { id: "root", tag: "div", text: null, styles: [], mobile: [], children: ["title", "metric"], binding: null, block: null },
  { id: "title", tag: "h1", text: "Dashboard", styles: [], mobile: [], children: [], binding: null, block: null },
  { id: "metric", tag: "div", text: null, styles: [], mobile: [], children: [], binding: "metric", block: null },
] }], bindings: [{ id: "metric", kind: "metric", label: "Vendas", format: "number", queries: [{ entity: "vendas", op: "count", field: null, dateField: null, filter: null, weight: 1 }], denominator: null, group: null }] });
const stream = async function* (events: unknown[]) { yield* events; };
describe("Síntese IA — uma chamada, validação nativa", () => {
  it("consome stream inteiro e aceita só contrato validado", async () => { mock.stream.mockResolvedValueOnce(stream([{ type: "response.output_text.delta", delta: JSON.stringify(output()) }, { type: "response.completed" }])); const start = mock.stream.mock.calls.length; const r = await requestUniversalSynthesis({ prompt: "Pedido", ir: ir() }); expect(r.ok).toBe(true); expect(mock.stream.mock.calls.length).toBe(start + 1); const args = mock.stream.mock.calls.at(-1)!; expect(args[0].text.format.type).toBe("json_schema"); expect(args[1]).toEqual({ maxRetries: 0 }); expect(args[1].signal).toBeUndefined(); });
  it("falha de inferência não dispara segunda chamada", async () => { mock.stream.mockRejectedValueOnce(Error("private provider text")); const start = mock.stream.mock.calls.length; const r = await requestUniversalSynthesis({ prompt: "Pedido", ir: ir() }); expect(r.ok).toBe(false); expect(JSON.stringify(r)).not.toContain("private provider text"); expect(mock.stream.mock.calls.length).toBe(start + 1); });
  it("recusa do provedor não vira composição nem nova tentativa", async () => { mock.stream.mockResolvedValueOnce(stream([{ type: "response.refusal.delta", delta: "no" }, { type: "response.completed" }])); const r = await requestUniversalSynthesis({ prompt: "Pedido", ir: ir() }); expect(r).toMatchObject({ ok: false, reason: "refused" }); });
  it("contrato com fonte inventada é recusado", async () => { const o = output(); o.bindings[0].queries[0].entity = "inventado"; mock.stream.mockResolvedValueOnce(stream([{ type: "response.output_text.delta", delta: JSON.stringify(o) }, { type: "response.completed" }])); const r = await requestUniversalSynthesis({ prompt: "Pedido", ir: ir() }); expect(r).toMatchObject({ ok: false, reason: "invalid" }); });
  it("JSON truncado não vira sucesso", async () => { mock.stream.mockResolvedValueOnce(stream([{ type: "response.output_text.delta", delta: "{}" }])); expect(await requestUniversalSynthesis({ prompt: "Pedido", ir: ir() })).toMatchObject({ ok: false, reason: "invalid" }); });
  it("provider schema usa referências visuais explícitas e não aceita propriedades extras", () => { const s = synthesisJSONSchema(["dashboard"]); expect(s.additionalProperties).toBe(false); expect(JSON.stringify(s)).toContain("^[a-z][a-z0-9_-]{0,63}$"); });
});
