import { test, expect } from "vitest";
import { readFileSync } from "fs";
test("planos", () => {
  const src = readFileSync("src/lib/nexora-engine-v2/apps.ts","utf8");
  const line = src.split("\n").find(l=>l.startsWith("planos:function(){var pp"))!;
  const m = line.match(/var pp=(function\(p\)\{.*?\}),pn=(function\(t\)\{.*?return t\.replace\(.*?\)\})/)!;
  const code = m[1].replace(/\\\\/g,"\\"); const code2=m[2].replace(/\\\\/g,"\\");
  const e=(s:string)=>s; const pp=eval("("+code+")"); const pn=eval("("+code2+")");
  expect(pp("R$ 449/mês")).toBe("R$ 449<small>/mês</small>");
  expect(pp("R$ 99 por ano")).toBe("R$ 99<small>/ano</small>");
  expect(pp("R$ 49")).toBe("R$ 49<small>/mês</small>");
  expect(pn("Pro vigência)")).toBe("Pro vigência");
});
