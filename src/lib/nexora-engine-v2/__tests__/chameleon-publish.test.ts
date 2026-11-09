import { describe, it, expect } from "vitest";
import { buildChameleonSpec, renderChameleonApp } from "../chameleon";
import { preparePublishedHtml } from "../../published-site";

describe("Camaleão publicado", () => {
  it("não recebe script de captura de leads", () => {
    const h = preparePublishedHtml(renderChameleonApp(buildChameleonSpec("app de gastos", "FinFlow")), "finflow");
    expect(h).toContain('data-app="chameleon"');
    expect(h).not.toContain("site-leads");
  });
});
