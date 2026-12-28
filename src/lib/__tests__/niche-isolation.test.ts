import { describe, expect, it } from "bun:test";
import { generateSystemSpecLocal } from "../system-spec-local-engine.server";
import { resolveBlueprint } from "../project-blueprint-resolver";

// R31 — Isolamento: nenhum nicho pode contaminar outro no engine local.
describe("niche isolation — engine local respeita ProjectBlueprint", () => {
  const cases: Array<{ prompt: string; expectedNiche: string; mustHave: string[]; mustNotHave: string[] }> = [
    {
      prompt: "Crie um SaaS de academia",
      expectedNiche: "academia",
      mustHave: ["students", "workouts"],
      mustNotHave: ["pets", "tutors", "consultations", "vaccinations"],
    },
    {
      prompt: "Crie um SaaS de restaurante",
      expectedNiche: "restaurante",
      mustHave: ["menu", "tables"],
      mustNotHave: ["pets", "students", "workouts"],
    },
    {
      prompt: "Crie um SaaS de barbearia",
      expectedNiche: "barbearia",
      mustHave: ["appointments", "services"],
      mustNotHave: ["pets", "students", "menu", "tables"],
    },
    {
      prompt: "Crie um SaaS para clínica veterinária",
      expectedNiche: "veterinaria",
      mustHave: ["pets", "owners"],
      mustNotHave: ["students", "workouts", "menu", "tables"],
    },
    {
      prompt: "Marketplace multi vendedor de produtos",
      expectedNiche: "marketplace",
      mustHave: ["sellers"],
      mustNotHave: ["pets", "students", "menu"],
    },
  ];

  for (const c of cases) {
    it(`${c.expectedNiche}: entidades corretas e sem contaminação`, () => {
      const bp = resolveBlueprint(c.prompt);
      expect(bp.nicho).toBe(c.expectedNiche);
      const spec = generateSystemSpecLocal(c.prompt, bp.categoria, bp);
      const names = new Set(spec.entities.map((e) => e.name));
      for (const m of c.mustHave) expect(names.has(m)).toBe(true);
      for (const m of c.mustNotHave) expect(names.has(m)).toBe(false);
      // Nunca cair para apenas users/roles/sessions/metrics como produto principal.
      const genericOnly = ["users", "sessions", "roles", "metrics"].every((n) => names.has(n));
      const productEntities = [...names].filter((n) => !["users", "sessions", "roles", "metrics", "notifications", "settings"].includes(n));
      expect(productEntities.length).toBeGreaterThan(0);
      expect(genericOnly && productEntities.length === 0).toBe(false);
    });
  }

  it("veterinária não injeta VetFlow/Thor/Mia em outros nichos", () => {
    const bp = resolveBlueprint("SaaS de academia");
    const spec = generateSystemSpecLocal("SaaS de academia", "saas", bp);
    const json = JSON.stringify(spec).toLowerCase();
    expect(json).not.toContain("vetflow");
    expect(json).not.toContain("\"thor\"");
    expect(json).not.toContain("\"mia\"");
    expect(json).not.toMatch(/veterin/);
  });
});
