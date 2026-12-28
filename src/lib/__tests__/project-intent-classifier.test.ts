import { describe, expect, it } from "bun:test";
import { classifyProjectIntent } from "../project-intent-classifier";

describe("project-intent-classifier — classificador único", () => {
  it("SaaS restaurante -> saas", () => {
    expect(classifyProjectIntent("SaaS restaurante")).toBe("saas");
  });

  it("aplicativo de academia -> application", () => {
    expect(classifyProjectIntent("aplicativo de academia")).toBe("application");
  });

  it("site institucional -> website", () => {
    expect(classifyProjectIntent("site institucional")).toBe("website");
  });
});
