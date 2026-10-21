import { describe, it, expect } from "vitest";
import { resolveSwipe, decideAxis, hintSeen, markHintSeen } from "../swipe-gesture";

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe("swipe Chat ⇄ Preview", () => {
  it("arraste curto não muda", () => expect(resolveSwipe(1, 40, 0.1)).toBe(1));
  it("arraste lento e longo (64px) abre Preview", () => expect(resolveSwipe(1, 64, 0.05)).toBe(2));
  it("flick rápido curto abre Preview", () => expect(resolveSwipe(1, 30, 0.5)).toBe(2));
  it("esquerda no Preview volta ao Chat", () => expect(resolveSwipe(2, -80, 0)).toBe(1));
  it("esquerda no Chat não faz nada", () => expect(resolveSwipe(1, -120, -1)).toBe(1));
  it("vertical continua rolando", () => expect(decideAxis(12, 40)).toBe("v"));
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
