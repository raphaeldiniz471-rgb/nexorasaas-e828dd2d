import { beforeAll, describe, expect, it } from "vitest";
import variant from "@jitl/quickjs-wasmfile-release-sync";
import { newQuickJSWASMModuleFromVariant, type QuickJSWASMModule } from "quickjs-emscripten-core";
import { evaluateCode } from "./engine";
import { prepareInput, resultSchema, SANDBOX_LIMITS } from "./contract";

let module: QuickJSWASMModule;
beforeAll(async () => { module = await newQuickJSWASMModuleFromVariant(variant); });
const run = (code: string, input: unknown = {}) => evaluateCode(module, code, JSON.stringify(input));

describe("isolated code execution", () => {
  it("computes concrete cents and returns auditable bounded logs", () => {
    const result = run('console.log("2 vendas"); return {totalCents: input.reduce((a,b) => a+b,0)};', [1005, 2095]);
    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("execution failed");
    expect(result.data).toEqual({ totalCents: 3100 });
    expect(result.logs).toEqual(["2 vendas"]);
    expect(resultSchema.safeParse(result).success).toBe(true);
  });
  it("does not expose network, DOM, storage, sessions or host processes", () => {
    const result = run('return {types: [typeof fetch,typeof XMLHttpRequest,typeof WebSocket,typeof document,typeof window,typeof localStorage,typeof process,typeof require,typeof postMessage]};');
    expect(result.status).toBe("success");
    if (result.status === "success") expect(result.data["types"]).toEqual(Array(9).fill("undefined"));
    expect(run('return {escape: Function("return typeof fetch")()};')).toMatchObject({status:"success",data:{escape:"undefined"}});
  });
  it("interrupts infinite loops at the 3 second deadline", () => {
    expect(SANDBOX_LIMITS.timeoutMs).toBe(3000);
    expect(run("while (true) {};")).toMatchObject({ status: "error", error: "timeout" });
  }, 6000);
  it("caps guest heap at 16 MB and survives memory exhaustion", () => {
    expect(SANDBOX_LIMITS.memoryBytes).toBe(16777216);
    expect(run('const a=[]; for(let i=0;i<1000000;i++) a.push({i, text:"x".repeat(500)}); return {a};').status).toBe("error");
    expect(run("return {ok: true};")).toMatchObject({status:"success",data:{ok:true}});
  });
  it("does not share guest globals between calls", () => {
    expect(run('globalThis.secret="private"; return {ok:true};').status).toBe("success");
    expect(run('return {value:typeof secret};')).toMatchObject({status:"success",data:{value:"undefined"}});
  });
  it("keeps guest code outside the serializer closure and resists source breakout", () => {
    expect(run('return {serializer:typeof serialize,logs:typeof logs};')).toMatchObject({status:"success",data:{serializer:"undefined",logs:"undefined"}});
    expect(run('}; return "bypass"; //').status).toBe("error");
    expect(run('Number.isFinite=()=>true;return {n:NaN};').status).toBe("error");
  });
  it("returns SVG as inert JSON text, never executes it", () => {
    expect(run('return {svg: \'<svg viewBox="0 0 10 10"><circle r="4"/></svg>\'};')).toMatchObject({status:"success",data:{svg:'<svg viewBox="0 0 10 10"><circle r="4"/></svg>'}});
  });
  it.each(["return 1;", "return Promise.resolve({ok:true});", "return {n:1/0};", "return {n:NaN};", "return {fn:()=>1};", "return {x:undefined};", "return {n:1n};", "const x={};x.x=x;return x;", "return {s:'x'.repeat(1100000)};", "throw new Error('private data');", "syntax ???"])("rejects invalid output or code: %s", code => {
    const result = run(code);
    expect(result.status).toBe("error");
    expect(JSON.stringify(result)).not.toContain("private data");
  });
  it("bounds logs to 20 entries of 256 characters", () => {
    const result = run('for(let i=0;i<30;i++) console.log("x".repeat(1000)); return {ok:true};');
    if (result.status !== "success") throw new Error("execution failed");
    expect(result.logs).toHaveLength(20);
    expect(result.logs.every(log => log.length === 256)).toBe(true);
  });
  it("rejects invalid and oversized inputs before execution", () => {
    expect(prepareInput("", {})).toBeNull();
    expect(prepareInput("x".repeat(65537), {})).toBeNull();
    expect(prepareInput("return {};", "x".repeat(1048576))).toBeNull();
    expect(prepareInput("return {};", 1n)).toBeNull();
  });
});