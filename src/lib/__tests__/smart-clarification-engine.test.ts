import { describe, expect, it } from "vitest";
import { detectAmbiguity } from "../smart-clarification-engine.server";

describe("Smart Clarification Engine", () => {
  it("permite aplicar uma cor explícita ao alvo global padrão", () => {
    expect(detectAmbiguity("mude a cor para verde", "unknown")).toEqual([]);
  });

  it("solicita somente a cor quando ela não foi informada", () => {
    expect(detectAmbiguity("mude a cor", "unknown")).toEqual(["color"]);
  });
});