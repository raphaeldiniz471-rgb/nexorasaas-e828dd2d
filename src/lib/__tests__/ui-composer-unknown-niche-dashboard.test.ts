import { describe, expect, it } from "bun:test";
import { composeUI } from "../ui-composer.server";
import type { SystemSpec } from "../system-spec.server";
import { officialFrontendManifest } from "./helpers/official-chain";

/**
 * Nichos fora do catálogo NÃO podem cair em templates genéricos por
 * categoria nem em `niche.dashboardMetrics`. O dashboard fallback deve ser
 * derivado do contexto real do spec (módulos + entidades declarados).
 */
function specWithModules(modules: string[], entities: string[]): SystemSpec {
  return {
    systemType: "saas",
    intention: { goal: "produto sob medida", audience: "", business: "", summary: "", niche: "nicho-inexistente-xyz" },
    entities: entities.map((n) => ({ name: n, fields: [{ name: "nome", type: "string" }], relations: [] })),
    states: [], flows: [], seed: [], roles: [], permissions: [],
    modules: modules.map((name) => ({ name, entities: [], routes: [] })),
    pages: [], routes: [], components: [], navigation: [], integrations: [],
    blueprint: { pages: [] },
    frontend: officialFrontendManifest(["/dashboard", "/operacoes"]),
  } as unknown as SystemSpec;
}

describe("composeUI — dashboard fallback para nichos desconhecidos", () => {
  it("nicho fora do catálogo → KPIs vêm de módulos reais (sem template genérico)", () => {
    const modules = ["Ordens de serviço", "Peças", "Clientes"];
    const entities = ["orders", "parts", "customers"];
    const spec = composeUI(specWithModules(modules, entities), "saas") as unknown as {
      pages: Array<{ slug: string; sections: Array<{ kind: string; props?: { items?: string[] } }> }>;
    };
    const dash = spec.pages.find((p) => p.slug === "dashboard")!;
    expect(dash).toBeTruthy();
    const kpi = dash.sections.find((s) => s.kind === "kpi-grid");
    expect(kpi).toBeTruthy();
    const items = kpi?.props?.items ?? [];
    // KPIs ancorados nos módulos reais declarados — nunca em métricas universais.
    expect(items.length).toBeGreaterThan(0);
    for (const mod of modules) {
      expect(items.some((it) => it.toLowerCase().includes(mod.toLowerCase()))).toBe(true);
    }
  });

  it("sem módulos: fallback usa entidades reais como âncora", () => {
    const spec = composeUI(specWithModules([], ["equipamentos", "manutencoes"]), "saas") as unknown as {
      pages: Array<{ slug: string; sections: Array<{ kind: string; props?: { items?: string[] } }> }>;
    };
    const dash = spec.pages.find((p) => p.slug === "dashboard")!;
    const kpi = dash.sections.find((s) => s.kind === "kpi-grid");
    const items = kpi?.props?.items ?? [];
    expect(items.length).toBeGreaterThan(0);
    expect(items.join(" ").toLowerCase()).toContain("equipamentos");
  });
});
