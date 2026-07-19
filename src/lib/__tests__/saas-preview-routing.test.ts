import { describe, expect, it } from "bun:test";
import {
  findSaasLandingPage,
  hasSaasPageArchitecture,
  isSaasPreviewExperience,
  resolvePreviewExperienceType,
} from "../saas-preview-routing";

describe("SaaS preview routing", () => {
  for (const slug of ["/", "/home", "/Landing", "/landing-page", "/landing_page"]) {
    it(`identifica a landing SaaS com slug ${slug}`, () => {
      expect(findSaasLandingPage([{ slug, title: "Página pública" }])?.slug).toBe(slug);
    });
  }

  it("usa metadados da página quando a IA gera um slug não convencional", () => {
    const page = { slug: "/apresentacao-produto", title: "Apresentação", type: "marketing" };
    expect(findSaasLandingPage([page])).toBe(page);
  });

  it("preserva SaaS do manifest mesmo quando system_type persistido é genérico", () => {
    const experience = resolvePreviewExperienceType("web", "SaaS");
    expect(experience).toBe("saas");
    expect(isSaasPreviewExperience(experience)).toBe(true);
  });

  it("reconhece a arquitetura SaaS mesmo com classificação genérica", () => {
    expect(hasSaasPageArchitecture([
      { slug: "/Landing", type: "marketing" },
      { slug: "/login", type: "auth" },
      { slug: "/dashboard", type: "dashboard" },
    ])).toBe(true);
  });
});