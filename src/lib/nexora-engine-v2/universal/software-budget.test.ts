import { describe, expect, it } from "vitest";
import { createSoftwareBudget, instrumentSoftware } from "./software-budget";

const run = (js: string) => new Function("__nxBudget", instrumentSoftware(js))(createSoftwareBudget(1000));
describe("limite cooperativo dos módulos", () => {
  it.each(["while(true){}", "for(;;);", "do {} while(true)", "function f(){f()} f()", "const f=()=>f();f()", "while(true){try{throw Error()}catch(e){}}"])("interrompe %s", js => {
    expect(() => run(js)).toThrow(/NX_EXECUTION_BUDGET/);
  });
  it("preserva resultado, labels, strings e diretivas", () => {
    expect(run(`function f(){'use strict'; let a=0; outer:for(let i=0;i<3;i++) if(i===1)continue outer;else a+=i; return a;} return [f(), (()=>"while(true)")()];`)).toEqual([2, "while(true)"]);
  });
  it("não reinicia o limite quando o módulo engole a exceção", () => {
    const guard = createSoftwareBudget(2);
    guard(); guard(); expect(guard).toThrow(); expect(guard).toThrow();
  });
  it("recusa código dinâmico e o identificador reservado", () => {
    expect(() => instrumentSoftware("eval('while(true){}')")).toThrow();
    expect(() => instrumentSoftware("import('remote')")).toThrow();
    expect(() => instrumentSoftware("const __nxBudget=()=>{};")).toThrow();
  });
});