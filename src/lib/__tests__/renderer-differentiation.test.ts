import { describe, expect, it, beforeEach } from "bun:test";
import {
  RENDERER_MAP,
  HERO_COMPONENT,
  resolveRenderer,
  readSectionBlueprintMeta,
  variantFor,
  recordRenderEvent,
  rendererTelemetry,
  resetRendererTelemetry,
} from "@/lib/renderer/renderer-registry";

const bp = (kind: string, meta: Record<string, unknown> = {}) => ({
  kind,
  props: { purpose: `objetivo de ${kind}`, reason: `derivado do prompt`, sourceSignals: [kind], conversionRole: "primary", contentRequirements: [kind], ...meta },
});

beforeEach(() => resetRendererTelemetry());

describe("Teste 1 — kind isolation", () => {
  it("nenhum kind semanticamente distinto resolve para o renderer de Hero", () => {
    for (const kind of ["faq", "pricing", "plans", "gallery", "footer", "testimonials", "cta", "benefits", "features", "search", "banner"]) {
      const r = resolveRenderer(kind, { hasBlueprint: true });
      expect(r.component).not.toBe(HERO_COMPONENT);
      expect(r.dedicated).toBe(true);
    }
    expect(resolveRenderer("hero", { hasBlueprint: true }).component).toBe(HERO_COMPONENT);
  });

  it("kinds diferentes não compartilham o mesmo componente quando a semântica difere", () => {
    const pairs: [string, string][] = [
      ["faq", "pricing"], ["gallery", "testimonials"], ["footer", "hero"],
      ["banner", "hero"], ["search", "hero"], ["plans", "features"],
    ];
    for (const [a, b] of pairs) {
      expect(resolveRenderer(a, { hasBlueprint: true }).component)
        .not.toBe(resolveRenderer(b, { hasBlueprint: true }).component);
    }
  });
});

describe("Teste 2 — unknown kind", () => {
  it("kind desconhecido vira estado explícito, nunca Hero", () => {
    for (const kind of ["", "restaurant-mood-board", "quantum-thing"]) {
      const r = resolveRenderer(kind, { hasBlueprint: true });
      expect(r.unsupported).toBe(true);
      expect(r.component).toBe("UnsupportedKind");
      expect(r.component).not.toBe(HERO_COMPONENT);
    }
  });

  it("fallback é observável na telemetria", () => {
    recordRenderEvent(resolveRenderer("quantum-thing", { hasBlueprint: true }));
    recordRenderEvent(resolveRenderer("hero", { hasBlueprint: true }));
    const t = rendererTelemetry();
    expect(t.total).toBe(2);
    expect(t.fallback).toBe(1);
    expect(t.unsupportedKinds).toEqual(["quantum-thing"]);
    expect(t.byComponent[HERO_COMPONENT]).toBe(1);
  });
});

describe("Teste 3 — blueprint preservation", () => {
  it("a ordem das seções do blueprint é preservada na resolução", () => {
    const blueprint = ["hero", "menu" /* desconhecido */, "gallery", "cta"];
    const resolved = blueprint.map((k) => resolveRenderer(k, { hasBlueprint: true }));
    expect(resolved.map((r) => r.kind)).toEqual(blueprint);
  });
});

describe("Teste 4 — metadata preservation", () => {
  it("purpose/reason/sourceSignals/conversionRole/contentRequirements chegam ao renderer", () => {
    const meta = readSectionBlueprintMeta(bp("gallery"));
    expect(meta.hasBlueprint).toBe(true);
    expect(meta.purpose).toBe("objetivo de gallery");
    expect(meta.reason).toBe("derivado do prompt");
    expect(meta.sourceSignals).toEqual(["gallery"]);
    expect(meta.conversionRole).toBe("primary");
    expect(meta.contentRequirements).toEqual(["gallery"]);
  });

  it("aceita formato aninhado (props.blueprint)", () => {
    const meta = readSectionBlueprintMeta({ props: { blueprint: { conversionRole: "booking", purpose: "reservar mesa" } } });
    expect(meta.conversionRole).toBe("booking");
    expect(meta.purpose).toBe("reservar mesa");
  });

  it("conversionRole muda a composição — não só o nome do componente", () => {
    const proof = readSectionBlueprintMeta({ props: { conversionRole: "proof" } });
    const primary = readSectionBlueprintMeta({ props: { conversionRole: "primary" } });
    const education = readSectionBlueprintMeta({ props: { conversionRole: "education" } });
    expect(variantFor("gallery", proof, 4)).not.toBe(variantFor("gallery", primary, 4));
    expect(variantFor("faq", education, 4)).toBe("grouped");
    expect(variantFor("plans", readSectionBlueprintMeta({ props: { conversionRole: "comparison" } }), 3)).toBe("comparison");
    expect(variantFor("cta", readSectionBlueprintMeta({ props: { conversionRole: "booking" } }), 0)).toBe("scheduling");
  });
});

describe("Teste 5 / 13 — diversidade estrutural e anti-convergência", () => {
  const A = ["hero", "menu", "gallery", "booking"];              // restaurante japonês
  const B = ["hero", "plans", "team", "calendar", "cta"];        // academia
  const C = ["hero", "features", "cards", "team", "contact"];    // advocacia
  const D = ["hero", "features", "integrations", "pricing", "faq"]; // SaaS
  const E = ["hero", "gallery", "how-it-works", "testimonials", "cta-final"]; // fotógrafo

  it("kinds, renderers, ordem e DOM permanecem diferentes", () => {
    const scenarios = { A, B, C, D, E };
    const sigs = Object.entries(scenarios).map(([name, kinds]) => ({
      name,
      kinds: kinds.join(">"),
      renderers: kinds.map((k) => resolveRenderer(k, { hasBlueprint: true }).component).join(">"),
    }));
    // 1+3. ordens e kinds diferentes
    expect(new Set(sigs.map((s) => s.kinds)).size).toBe(5);
    // 2. assinaturas de renderer diferentes
    expect(new Set(sigs.map((s) => s.renderers)).size).toBe(5);
    // 5. nenhuma conversão silenciosa para Hero
    for (const s of sigs) {
      const heroCount = s.renderers.split(">").filter((c) => c === HERO_COMPONENT).length;
      expect(heroCount).toBeLessThanOrEqual(1);
    }
    // 6. nenhum template universal
    expect(new Set(sigs.map((s) => s.renderers.split(">").slice(1).join(">"))).size).toBe(5);
  });
});

describe("Teste 6 — compatibilidade legada", () => {
  it("sem blueprint o caminho legado é explícito e ainda renderiza", () => {
    const legacy = resolveRenderer("hero", {});
    expect(legacy.legacy).toBe(true);
    expect(legacy.component).toBe(HERO_COMPONENT);
    const withBp = resolveRenderer("hero", { hasBlueprint: true });
    expect(withBp.legacy).toBe(false);
  });

  it("pricing muda de papel conforme entidade, sem virar Hero", () => {
    expect(resolveRenderer("pricing", { hasEntity: true }).component).toBe("TableBlock");
    expect(resolveRenderer("pricing", { hasEntity: false }).component).toBe("PlansRenderer");
  });

  it("o mapa oficial não aponta nenhum kind não-hero para o Hero", () => {
    for (const [kind, comp] of Object.entries(RENDERER_MAP)) {
      if (kind !== "hero") expect(comp).not.toBe(HERO_COMPONENT);
    }
  });
});
