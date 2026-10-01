import { describe, expect, it } from "vitest";
import { normalizeStyle } from "@/lib/experience";
import { languageInstruction } from "@/lib/experience.server";

describe("Experience Engine personalities", () => {
  it("normalizes Portuguese and canonical names", () => {
    expect(normalizeStyle("LÚDICA")).toBe("playful");
    expect(normalizeStyle(" prática ")).toBe("practical");
    expect(normalizeStyle("profissional")).toBe("professional");
    expect(normalizeStyle("unknown")).toBe("professional");
  });

  it("adds personality and language to the AI contract", () => {
    const instruction = languageInstruction("pt-BR", "João", "practical");
    expect(instruction).toContain("português do Brasil");
    expect(instruction).toContain("João");
    expect(instruction).toContain("direta, curta e orientada à ação");
  });
});