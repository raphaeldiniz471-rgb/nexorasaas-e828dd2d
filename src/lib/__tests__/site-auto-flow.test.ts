import { describe, expect, it } from "bun:test";
import { requiresDiscoveryInterview, classifyProjectIntent } from "../project-intent-classifier";

describe("site flow", () => {
  it("site institucional -> website", () => {
    expect(classifyProjectIntent("Crie um site institucional")).toBe("website");
    expect(requiresDiscoveryInterview("Crie um site institucional")).toBe(false);
  });

  it("SaaS -> entrevista obrigatória", () => {
    expect(requiresDiscoveryInterview("Crie um SaaS de gestão")).toBe(true);
  });

  it("Application -> entrevista bypass", () => {
    expect(requiresDiscoveryInterview("Crie um aplicativo de academia")).toBe(false);
  });
});
