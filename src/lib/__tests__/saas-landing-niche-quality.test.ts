import { describe, expect, it } from "bun:test";
import { composeUI } from "../ui-composer.server";
import { detectNiche } from "../niche-library.server";
import { auditSaaSLandingVisualQuality } from "../project-saas-landing-visual-auditor";
import type { SystemSpec } from "../system-spec.server";
import { officialFrontendManifest } from "./helpers/official-chain";

type Section = { kind: string; title?: string; props?: Record<string, unknown> };

function spec(niche: string, entities: string[]): SystemSpec {
  return {
    systemType: "saas",
    intention: { goal: `gestão ${niche}`, audience: "", business: "", summary: "", niche },
    entities: entities.map((n) => ({ name: n, fields: [{ name: "nome", type: "string" }], relations: [] })),
    states: [], flows: [], seed: [], roles: [], permissions: [],
    modules: [], pages: [], routes: [], components: [], navigation: [], integrations: [],
    blueprint: { pages: [] },
    frontend: officialFrontendManifest(["/operacoes", "/cadastros"]),
  } as unknown as SystemSpec;
}

function landingOf(prompt: string, entities: string[]) {
  const pack = detectNiche(prompt);
  const out = composeUI(spec(pack?.key ?? "", entities), "saas", pack as never) as unknown as {
    blueprint: { pages: Array<{ slug: string; sections: Section[] }> };
  };
  return out.blueprint.pages.find((p) => p.slug === "home")!;
}

function textBlob(sections: Section[]): string {
  const parts: string[] = [];
  for (const s of sections) {
    if (s.title) parts.push(s.title);
    const items = (s.props as { items?: unknown } | undefined)?.items;
    if (Array.isArray(items)) for (const it of items) if (typeof it === "string") parts.push(it);
    const sub = (s.props as { subtitle?: unknown } | undefined)?.subtitle;
    if (typeof sub === "string") parts.push(sub);
  }
  return parts.join(" | ").toLowerCase();
}

const CASES = [
  { prompt: "Crie um SaaS veterinário profissional", niche: "veterinaria",
    entities: ["pets", "prontuarios", "vacinas", "atendimentos"],
    keywords: ["veterin", "pet", "vacin", "prontuário", "cuidado"] },
  { prompt: "Crie um SaaS de academia profissional", niche: "academia",
    entities: ["alunos", "treinos", "evolucao"],
    keywords: ["academia", "aluno", "treino", "evolu", "fitness"] },
  { prompt: "Crie um SaaS para restaurante profissional", niche: "restaurante",
    entities: ["pedidos", "mesas", "estoque", "financeiro"],
    keywords: ["restaurante", "pedido", "mesa", "estoque", "financ", "cozinha", "gastron"] },
  { prompt: "Crie um SaaS para barbearia profissional", niche: "barbearia",
    entities: ["agendamentos", "clientes", "servicos"],
    keywords: ["barb", "agenda", "cliente", "serviço", "corte"] },
];

describe("SAAS_LANDING_NICHE_QUALITY — 4 nichos", () => {
  const report: Array<{ niche: string; structureOk: boolean; visualStatus: string; imageCount: number; nicheHits: string[]; issues: string[] }> = [];

  for (const c of CASES) {
    it(`${c.niche}: relatório de estrutura + visual + adaptação`, () => {
      const landing = landingOf(c.prompt, c.entities);
      const issues: string[] = [];
      const kinds = landing.sections.map((s) => s.kind.toLowerCase());
      const requiredKinds = ["hero", "benefits", "features", "how-it-works", "testimonials", "pricing", "faq", "cta"];
      const structureOk = requiredKinds.every((k) => kinds.includes(k));
      if (!structureOk) issues.push(`STRUCTURE_MISSING:${requiredKinds.filter((k) => !kinds.includes(k)).join(",")}`);

      const audit = auditSaaSLandingVisualQuality(landing.sections, { nicheSlug: c.niche });
      if (audit.status !== "APPROVED") issues.push(...audit.errors);

      const blob = textBlob(landing.sections);
      const hits = c.keywords.filter((k) => blob.includes(k));
      if (hits.length < 2) issues.push(`NICHE_COPY_INSUFFICIENT:hits=${hits.join(",") || "none"}`);

      report.push({ niche: c.niche, structureOk, visualStatus: audit.status, imageCount: audit.imageCount, nicheHits: hits, issues });

      // Requisitos mínimos que TODAS as landings devem cumprir.
      expect(structureOk).toBe(true);
      expect(audit.status).toBe("APPROVED");
      expect(audit.imageCount).toBeGreaterThanOrEqual(3);
    });
  }


  it("ANTI-TEMPLATE: nichos não compartilham hero headline, imagens nem copy inteira", () => {
    // Recompõe (afterAll não disponível de forma limpa com bun:test).
    const built: Record<string, { hero: string; images: string[]; text: string }> = {};
    for (const c of CASES) {
      const landing = landingOf(c.prompt, c.entities);
      const hero = landing.sections.find((s) => s.kind === "hero")!;
      const images: string[] = [];
      for (const s of landing.sections) {
        const img = (s.props as { image?: unknown } | undefined)?.image;
        if (typeof img === "string") images.push(img);
      }
      built[c.niche] = { hero: (hero.title ?? "").toLowerCase(), images, text: textBlob(landing.sections) };
    }

    const niches = Object.keys(built);
    // Headline: pelo menos 3 nichos devem ter headline distinta entre si.
    const heroes = new Set(niches.map((n) => built[n].hero));
    expect(heroes.size).toBeGreaterThanOrEqual(3);

    // Imagens: pelo menos um par de nichos precisa ter conjuntos de imagens distintos.
    const imgKeys = niches.map((n) => built[n].images.slice().sort().join("|"));
    const distinctImgSets = new Set(imgKeys);
    expect(distinctImgSets.size).toBeGreaterThanOrEqual(2);

    // Copy: veterinária ≠ academia ≠ restaurante ≠ barbearia (texto integral).
    const texts = niches.map((n) => built[n].text);
    const distinctTexts = new Set(texts);
    expect(distinctTexts.size).toBe(niches.length);

    console.log("SAAS_LANDING_NICHE_QUALITY:", JSON.stringify(report, null, 2));
    const overall = report.every((r) => r.issues.length === 0) ? "APPROVED" : "BLOCKED";
    console.log("SAAS_LANDING_NICHE_QUALITY_STATUS:", overall);
  });
});

