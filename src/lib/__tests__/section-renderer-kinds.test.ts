import { describe, expect, it } from "bun:test";
import { validateManifestSections } from "@/components/ai-builder/system-render-engine";

describe("SectionRenderer — kinds oficiais da landing SaaS", () => {
  it("aceita todos os kinds do manifesto do Blueprint Engine", () => {
    const sections = [
      { kind: "hero" },
      { kind: "benefits" },
      { kind: "features" },
      { kind: "how-it-works" },
      { kind: "testimonials" },
      { kind: "pricing" },
      { kind: "faq" },
      { kind: "cta" },
      { kind: "cta-final" },
      { kind: "plans" },
    ];
    expect(validateManifestSections(sections)).toEqual([]);
  });
});
