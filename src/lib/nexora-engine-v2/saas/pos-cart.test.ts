import { describe, expect, it } from "vitest";
import { CART_MATH, cartSubtotal } from "./pos-cart";
import { SAAS_RUNTIME } from "./runtime";
import { visualTokens } from "./visual-compiler";
import { workspaceAtmosphere } from "./workspace-atmosphere";
import { guardCompiledVisualEdit } from "./visual-edit-guard";

type CartHarness = {
  add: (id: string) => void;
  submit: () => void;
  setFail: (n: number) => void;
  setInvalid: (value: boolean) => void;
  changePrice: () => void;
  rows: Array<{ produto: string; quantidade: number; total: number; cliente: string }>;
  pending: () => string[];
};
function harness(): CartHarness {
  const start = SAAS_RUNTIME.indexOf("var OP={},OPQ={},CART={};");
  const end = SAAS_RUNTIME.indexOf("// Gaveta de cadastro", start);
  if (start < 0 || end < 0) throw new Error("Missing canonical operation code");
  return new Function(`${CART_MATH}
var listeners={},document={addEventListener:function(n,f){listeners[n]=f}},CLOUD=false,who=null;
var ce={slug:'vendas',label:'Vendas',fields:[{name:'produto',label:'Produto',type:'text'},{name:'quantidade',label:'Quantidade',type:'number'},{name:'total',label:'Total',type:'money'},{name:'cliente',label:'Cliente',type:'text'}]},pe={slug:'produtos',fields:[{name:'preco',type:'money'}]};
var B={relations:[{id:'r',from:'vendas',to:'produtos',field:'produto'}]},products={a:{id:'a',preco:19.9},b:{id:'b',preco:7.35}},rows=[],fail=0,invalid=false,count=0;
var fields={produto:{value:''},quantidade:{value:''},total:{value:''},cliente:{value:'João'}},form={dataset:{entity:'vendas',nxPosCheckout:'scope'}},dlg={open:true};
function ent(s){return s==='vendas'?ce:pe}function idx(){return products}function labelOf(en,r){return r.id}function listScope(){return 'scope'}function renderAll(){}function toast(){}function failMsg(){return 'failure'}function fieldEl(f,n){return fields[n]}function validate(){return invalid?{focus:function(){}}:null}function fieldsIn(f,en){return en.fields}function calc(){}function uid(){return String(++count)}function closeForm(){dlg.open=false}function money(v){return Number(String(v).replace(',','.'))}
var store={put:function(s,o){if(fail&&rows.length+1===fail)return false;rows.push(o);return true}};
${SAAS_RUNTIME.slice(start, end)}
return {add:function(id){listeners.click({target:{closest:function(){return {dataset:{nxPosAdd:'r|'+id},closest:function(){return {}}}}}})},submit:function(){listeners.submit({target:form,preventDefault:function(){},stopImmediatePropagation:function(){}})},setFail:function(n){fail=n},setInvalid:function(v){invalid=v},changePrice:function(){products.a.preco=20},rows:rows,pending:function(){return posCart('scope').map(function(l){return l.id})}};
`)() as CartHarness;
}

describe("Bloco 4B: gravação pelo executor canônico", () => {
  it("grava cada item com quantidade e subtotal, copiando os campos comuns", () => {
    const h = harness();
    h.add("a"); h.add("a"); h.add("a"); h.add("b"); h.add("b"); h.submit();
    expect(h.rows.map((r) => [r.produto, r.quantidade, r.total, r.cliente])).toEqual([["a", 3, 59.7, "João"], ["b", 2, 14.7, "João"]]);
    expect(h.pending()).toEqual([]);
  });
  it("valida todas as linhas antes de gravar qualquer item", () => {
    const h = harness(); h.add("a"); h.add("b"); h.setInvalid(true); h.submit();
    expect(h.rows).toEqual([]);
    expect(h.pending()).toEqual(["a", "b"]);
  });
  it("falha parcial não apaga nem reenvia o item já registrado", () => {
    const h = harness(); h.add("a"); h.add("b"); h.setFail(2); h.submit();
    expect(h.rows.map((r) => r.produto)).toEqual(["a"]);
    expect(h.pending()).toEqual(["b"]);
  });
  it("preço alterado depois de adicionar bloqueia a gravação sem perder o carrinho", () => {
    const h = harness(); h.add("a"); h.changePrice(); h.submit();
    expect(h.rows).toEqual([]);
    expect(h.pending()).toEqual(["a"]);
  });
});

describe("Bloco 4B: cálculo do carrinho", () => {
  it("multiplica quantidade e soma em centavos, inclusive preços decimais", () => {
    expect(cartSubtotal(19.9, 3)).toBe(59.7);
    expect(cartSubtotal(0.1, 3)).toBe(0.3);
    const a = cartSubtotal(19.9, 3), b = cartSubtotal(7.35, 2);
    expect(a === null || b === null ? null : (Math.round(a * 100) + Math.round(b * 100)) / 100).toBe(74.4);
  });
  it("recusa quantidades negativas, zero, fracionárias e não finitas", () => {
    for (const q of [-1, 0, 1.5, NaN, Infinity]) expect(cartSubtotal(10, q)).toBeNull();
  });
  it("não inventa preço para valores inválidos e permite um preço real zero", () => {
    for (const p of [-0.01, NaN, Infinity]) expect(cartSubtotal(p, 1)).toBeNull();
    expect(cartSubtotal(0, 2)).toBe(0);
  });
  it("recusa total fora da precisão inteira segura", () => {
    expect(cartSubtotal(Number.MAX_SAFE_INTEGER, 2)).toBeNull();
    expect(cartSubtotal(1, Number.MAX_SAFE_INTEGER)).toBeNull();
  });
  it("o navegador executa exatamente a mesma função, sem dependência de servidor", () => {
    const run = new Function(`${CART_MATH};return cartSubtotal(19.9,3)`);
    expect(run()).toBe(59.7);
    expect(() => new Function(SAAS_RUNTIME)).not.toThrow();
  });
});

describe("Bloco 4B: soberania do pedido e compatibilidade", () => {
  it("acabamento é determinístico e não muda a cor ou o tema pedido", () => {
    const t = visualTokens("SaaS de clínica, tema escuro, verde, compacto");
    const before = JSON.stringify(t);
    expect(t.mode).toBe("dark");
    expect(t.density).toBe("compact");
    expect(workspaceAtmosphere(t)).toBe(workspaceAtmosphere(t));
    expect(JSON.stringify(t)).toBe(before);
  });
  it("edição visual continua recusando código antigo, sem atualizar silenciosamente", () => {
    const html = (runtime: string) => `<html data-compiler="nexora.visual.v1"><script id="nx-data" type="application/json">{}</script><script id="nx-runtime">${runtime}</script></html>`;
    const current = html(SAAS_RUNTIME), older = html(SAAS_RUNTIME.replace("var OP={},OPQ={},CART={};", "var OP={},OPQ={};"));
    expect(() => guardCompiledVisualEdit(current, current)).not.toThrow();
    expect(() => guardCompiledVisualEdit(older, older)).toThrow("versão anterior foi preservada");
  });
});