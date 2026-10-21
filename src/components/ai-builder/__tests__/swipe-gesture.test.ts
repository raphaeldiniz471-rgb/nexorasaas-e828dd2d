import { describe, it, expect } from "vitest";
import { resolveSwipe, decideAxis, hintSeen, markHintSeen } from "../swipe-gesture";

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe("swipe Chat ⇄ Preview", () => {
  it("toque acidental (30px lento) não muda", () => expect(resolveSwipe(1, 30, 0.1)).toBe(1));
  it("arraste lento de 44px abre Preview", () => expect(resolveSwipe(1, 44, 0.05)).toBe(2));
  it("flick rápido curto (20px) abre Preview", () => expect(resolveSwipe(1, 20, 0.3)).toBe(2));
  it("flick de 10px não abre", () => expect(resolveSwipe(1, 10, 1)).toBe(1));
  it("esquerda no Preview volta ao Chat", () => expect(resolveSwipe(2, -50, 0)).toBe(1));
  it("esquerda no Chat não faz nada", () => expect(resolveSwipe(1, -120, -1)).toBe(1));
  it("vertical continua rolando", () => expect(decideAxis(12, 40)).toBe("v"));
  it("diagonal levemente horizontal decide h", () => expect(decideAxis(20, 17)).toBe("h"));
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
