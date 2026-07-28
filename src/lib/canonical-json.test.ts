import { describe, it, expect } from "vitest";
import { createHash } from "crypto";
import { canonicalJsonStringify } from "./canonical-json";

const sum = (v: unknown) => createHash("sha256").update(canonicalJsonStringify(v)).digest("hex");

describe("canonicalJsonStringify", () => {
  it("mesma ordem", () => {
    expect(sum({ a: 1, b: 2 })).toBe(sum({ a: 1, b: 2 }));
  });

  it("ordem diferente", () => {
    expect(sum({ a: 1, b: 2 })).toBe(sum({ b: 2, a: 1 }));
  });

  it("objetos aninhados", () => {
    expect(sum({ x: { p: 1, q: { z: true, y: null } } })).toBe(
      sum({ x: { q: { y: null, z: true }, p: 1 } }),
    );
  });

  it("arrays preservam ordem", () => {
    expect(sum({ l: [1, 2, 3] })).toBe(sum({ l: [1, 2, 3] }));
    expect(sum({ l: [1, 2, 3] })).not.toBe(sum({ l: [3, 2, 1] }));
  });

  it("arrays de objetos com chaves fora de ordem", () => {
    expect(sum([{ a: 1, b: 2 }])).toBe(sum([{ b: 2, a: 1 }]));
  });

  it("unicode e acentos", () => {
    expect(sum({ nome: "Ação — 日本語 🚀" })).toBe(sum({ nome: "Ação — 日本語 🚀" }));
    expect(sum({ nome: "Ação" })).not.toBe(sum({ nome: "Acao" }));
  });

  it("null, boolean, números, strings", () => {
    expect(canonicalJsonStringify({ b: false, n: null, num: 1.5, s: "x", t: true })).toBe(
      '{"b":false,"n":null,"num":1.5,"s":"x","t":true}',
    );
    expect(sum({ n: null })).not.toBe(sum({ n: 0 }));
    expect(sum({ n: 1 })).not.toBe(sum({ n: "1" }));
  });

  it("objetos grandes com chaves embaralhadas", () => {
    const big: Record<string, unknown> = {};
    for (let i = 0; i < 500; i++) big[`k${i}`] = { i, ok: i % 2 === 0, tags: [`t${i}`, null] };
    const shuffled = Object.fromEntries(Object.entries(big).sort(() => Math.random() - 0.5));
    expect(sum(shuffled)).toBe(sum(big));
  });
});
