import { beforeAll, describe, expect, it } from "vitest";
import variant from "@jitl/quickjs-wasmfile-release-sync";
import { newQuickJSWASMModuleFromVariant, type QuickJSWASMModule } from "quickjs-emscripten-core";
import { evaluateCode } from "../sandbox/engine";
import { failure } from "../sandbox/contract";
import { buildCodePrompt, checkScript, codeOutputSchema, decideCodeRoute, describeInput, extractScript } from "./route";
import { runCodePipeline, type CodePlan } from "./run";

let module: QuickJSWASMModule;
beforeAll(async () => { module = await newQuickJSWASMModuleFromVariant(variant); });
const execute = async (code: string, input: unknown) => evaluateCode(module, code, JSON.stringify(input));
const GOOD = 'const t = input.vendas.reduce((a, v) => a + Math.round(v.valor * 100), 0); return { metrics: [{ label: "Total", value: t, format: "money_cents" }], table: null, notes: [] };';
const plans = (...list: CodePlan[]) => { const calls: unknown[] = []; return { calls, plan: async (r: unknown) => { calls.push(r); return list[calls.length - 1] ?? { route: "unavailable" as const }; } }; };
const vendas = { vendas: [{ valor: 10.05 }, { valor: 20.95 }, { valor: 0.1 }, { valor: 0.2 }] };

describe("roteador de código", () => {
  it("usa código para conta com números e para análise de dados", () => {
    expect(decideCodeRoute("Calcule a margem: vendi 28.850 e paguei 832,93 de taxas").useCode).toBe(true);
    expect(decideCodeRoute("quanto é 1250 * 12?").useCode).toBe(true);
    expect(decideCodeRoute("Analise esta planilha e me dê o ranking", true).useCode).toBe(true);
  });
  it("mantém conversa, explicação e informação do mundo em texto", () => {
    for (const m of ["Oi, tudo bem?", "O que é margem de contribuição?", "Qual a cotação do dólar hoje?", "Reunião em 12/03 às 15h", "Escreva um post sobre os 5 benefícios do produto", "Qual o total de habitantes do Brasil?"])
      expect(decideCodeRoute(m).useCode, m).toBe(false);
    expect(decideCodeRoute("Me explique esta planilha", true).useCode).toBe(false);
  });
});

describe("estrutura enviada à IA", () => {
  it("leva colunas, tipos, contagem e só 3 exemplos — nunca as demais linhas", () => {
    const rows = Array.from({ length: 500 }, (_, i) => ({ cliente: `Cliente ${i}`, cpf: `000.000.000-${String(i).padStart(2, "0")}`, valor: i }));
    const text = describeInput({ extrato: rows });
    expect(JSON.parse(text)).toMatchObject({ extrato: { rows: 500, columns: { cliente: "string", cpf: "string", valor: "number" } } });
    expect(JSON.parse(text).extrato.sample).toHaveLength(3);
    expect(text).not.toContain("Cliente 3\"");
    expect(text).not.toContain("Cliente 499");
    expect(text.length).toBeLessThanOrEqual(6000);
  });
  it("monta o pedido de correção com o motivo e o código anterior", () => {
    const prompt = buildCodePrompt({ message: "some", schema: "{}", previousCode: "return 1", previousError: "invalid_output" });
    expect(prompt).toContain("TENTATIVA ANTERIOR FALHOU");
    expect(prompt).toContain("return 1");
    expect(buildCodePrompt({ message: "some", schema: "{}" })).not.toContain("TENTATIVA");
  });
});

describe("conferência do script e da saída", () => {
  it("extrai o código de cercas e reconhece a recusa", () => {
    expect(extractScript("```js\nreturn {a:1};\n```")).toBe("return {a:1};");
    expect(extractScript("SEM_CODIGO.")).toBe("");
  });
  it("recusa assíncrono, módulos, rede e script sem retorno", () => {
    expect(checkScript(GOOD)).toBe(true);
    expect(checkScript('const importancia = 2; return { v: importancia };')).toBe(true);
    for (const bad of ["", "const a = 1;", "return await x;", "import x from 'y'; return {};", "return fetch('https://a');", "return require('fs');", `return "${"x".repeat(70_000)}";`])
      expect(checkScript(bad), bad.slice(0, 30)).toBe(false);
  });
  it("aceita só o formato de saída combinado", () => {
    expect(codeOutputSchema.safeParse({ metrics: [{ label: "Total", value: 3130, format: "money_cents" }], table: null, notes: [] }).success).toBe(true);
    for (const bad of [{ total: 1 }, { metrics: [], table: null, notes: [] }, { metrics: [{ label: "x", value: 1, format: "brl" }], table: null, notes: [] }, { metrics: [{ label: "x", value: 1, format: "number" }], table: null, notes: [], extra: 1 }])
      expect(codeOutputSchema.safeParse(bad).success).toBe(false);
  });
});

describe("execução com autocorreção", () => {
  it("entrega o total exato em centavos na primeira tentativa", async () => {
    const p = plans({ route: "code", code: GOOD });
    const out = await runCodePipeline("Some as vendas", vendas, { plan: p.plan, execute });
    expect(out).toMatchObject({ kind: "result", attempts: 1, output: { metrics: [{ value: 3130 }] } });
    const sample = JSON.parse((p.calls[0] as { schema: string }).schema).vendas.sample;
    expect(sample).toEqual([{ valor: 10.05 }, { valor: 20.95 }, { valor: 0.1 }]);
  });
  it("corrige erro de execução, saída inválida e script inválido, informando o motivo", async () => {
    const p = plans({ route: "code", code: "return { metrics: input.naoExiste.map(x => x), table: null, notes: [] };" }, { route: "code", code: "return { total: 3130 };" }, { route: "code", code: GOOD });
    const out = await runCodePipeline("Some as vendas", vendas, { plan: p.plan, execute });
    expect(out).toMatchObject({ kind: "result", attempts: 3, output: { metrics: [{ value: 3130 }] } });
    expect(p.calls[1]).toMatchObject({ attempt: 1, previousError: "execution_error" });
    expect(p.calls[2]).toMatchObject({ attempt: 2, previousError: "invalid_output" });
    const q = plans({ route: "code", code: "return await 1;" }, { route: "code", code: GOOD });
    expect(await runCodePipeline("Some", vendas, { plan: q.plan, execute })).toMatchObject({ kind: "result", attempts: 2 });
    expect(q.calls[1]).toMatchObject({ previousError: "invalid_script" });
  });
  it("para em 3 tentativas e nunca devolve número sem execução válida", async () => {
    const bad: CodePlan = { route: "code", code: "return { total: 1 };" };
    const p = plans(bad, bad, bad, { route: "code", code: GOOD });
    expect(await runCodePipeline("Some", vendas, { plan: p.plan, execute })).toEqual({ kind: "failed", reason: "invalid_output", attempts: 3 });
    expect(p.calls).toHaveLength(3);
  });
  it("laço infinito vira tempo esgotado e é corrigido", async () => {
    const p = plans({ route: "code", code: "while (true) {} return {};" }, { route: "code", code: GOOD });
    const out = await runCodePipeline("Some", vendas, { plan: p.plan, execute });
    expect(out).toMatchObject({ kind: "result", attempts: 2 });
    expect(p.calls[1]).toMatchObject({ previousError: "timeout" });
  }, 15_000);
  it("texto não executa nada; indisponível, ocupado e cancelado não repetem", async () => {
    let ran = 0;
    const spy = async (c: string, i: unknown) => { ran++; return execute(c, i); };
    expect(await runCodePipeline("Oi", {}, { plan: plans({ route: "text" }).plan, execute: spy })).toEqual({ kind: "text" });
    expect(await runCodePipeline("Some", {}, { plan: plans({ route: "unavailable" }).plan, execute: spy })).toMatchObject({ kind: "failed", reason: "unavailable" });
    expect(await runCodePipeline("Some", {}, { plan: async () => { throw new Error("rede"); }, execute: spy })).toMatchObject({ kind: "failed", reason: "unavailable" });
    expect(ran).toBe(0);
    const busy = plans({ route: "code", code: GOOD }, { route: "code", code: GOOD });
    expect(await runCodePipeline("Some", vendas, { plan: busy.plan, execute: async () => failure("busy") })).toEqual({ kind: "failed", reason: "busy", attempts: 1 });
    expect(busy.calls).toHaveLength(1);
    const ctl = new AbortController(); ctl.abort();
    expect(await runCodePipeline("Some", vendas, { plan: busy.plan, execute }, ctl.signal)).toMatchObject({ kind: "failed", reason: "cancelled" });
  });
});
