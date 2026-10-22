import { describe, it, expect } from "vitest";
import { resolveSwipe, decideAxis, hintSeen, markHintSeen } from "../swipe-gesture";

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe("swipe Chat ⇄ Preview", () => {
  it("toque acidental (20px lento) não muda", () => expect(resolveSwipe(1, -20, -0.1)).toBe(1));
  it("arraste lento de 32px abre Preview", () => expect(resolveSwipe(1, -32, -0.05)).toBe(2));
  it("flick rápido curto (12px) abre Preview", () => expect(resolveSwipe(1, -12, -0.2)).toBe(2));
  it("flick de 8px não abre", () => expect(resolveSwipe(1, -8, -1)).toBe(1));
  it("direita no Preview volta ao Chat", () => expect(resolveSwipe(2, 40, 0)).toBe(1));
  it("direita no Chat não faz nada", () => expect(resolveSwipe(1, 120, 1)).toBe(1));
  it("vertical continua rolando", () => expect(decideAxis(10, 40)).toBe("v"));
  it("tremor pequeno ainda não decide", () => expect(decideAxis(8, 10)).toBe(null));
  it("arco do polegar (20,22) decide h", () => expect(decideAxis(20, 22)).toBe("h"));
  it("horizontal decide h", () => expect(decideAxis(30, 5)).toBe("h"));
});

describe("orientação por projeto", () => {
  it("aparece uma vez por projeto", () => {
    const s = mem();
    expect(hintSeen(s, "a")).toBe(false);
    markHintSeen(s, "a");
    expect(hintSeen(s, "a")).toBe(true);
    expect(hintSeen(s, "b")).toBe(false);
  });
});
