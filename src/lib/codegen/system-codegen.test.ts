import { describe, it, expect } from "vitest";
import { generateSystemCode, CODEGEN_VERSION } from "./system-codegen";

const manifest = {
  systemType: "saas",
  designSystem: { tokens: { colors: { primary: "#ff0055", accent: "#00d5ff" } } },
  database: {
    entities: [
      { name: "cliente", label: "Cliente", fields: [{ name: "nome", type: "string", required: true }, { name: "valor", type: "number" }] },
    ],
  },
  blueprint: {
    pages: [
      {
        slug: "home",
        title: "Início",
        type: "landing",
        sections: [
          { kind: "hero", title: "Bem-vindo", props: { items: ["a", "b"] } },
          { kind: "faq", title: "Dúvidas" },
        ],
      },
      { slug: "painel", title: "Painel", type: "dashboard", sections: [{ kind: "kpi-grid", data: "cliente" }] },
    ],
  },
};

describe("nexora system codegen", () => {
  const result = generateSystemCode(manifest, "Teste SaaS");
  const paths = result.files.map((f) => f.path);

  it("emite arquivos de código reais", () => {
    expect(result.stats.generatorVersion).toBe(CODEGEN_VERSION);
    expect(result.stats.fileCount).toBeGreaterThan(5);
    expect(paths).toContain("src/App.tsx");
    expect(paths).toContain("src/routes.tsx");
    expect(paths).toContain("src/pages/home.tsx");
    expect(paths).toContain("src/pages/painel.tsx");
    expect(paths).toContain("src/lib/entities.ts");
    expect(paths).toContain("src/theme.css");
  });

  it("emite um componente por tipo de seção", () => {
    expect(paths).toContain("src/components/sections/HeroSection.tsx");
    expect(paths).toContain("src/components/sections/FaqSection.tsx");
    expect(paths).toContain("src/components/sections/KpiGridSection.tsx");
    const registry = result.files.find((f) => f.path === "src/components/sections/registry.ts")!;
    expect(registry.content).toContain('"kpi-grid": KpiGridSection');
  });

  it("mapeia landing para a rota raiz", () => {
    const routes = result.files.find((f) => f.path === "src/routes.tsx")!;
    expect(routes.content).toContain('{ path: "/", title: "Início"');
    expect(routes.content).toContain('{ path: "/painel"');
  });

  it("tipa entidades do manifest", () => {
    const ents = result.files.find((f) => f.path === "src/lib/entities.ts")!;
    expect(ents.content).toContain("export type Cliente");
    expect(ents.content).toContain('"nome": string;');
    expect(ents.content).toContain('"valor"?: number;');
  });

  it("propaga tokens de design", () => {
    const css = result.files.find((f) => f.path === "src/theme.css")!;
    expect(css.content).toContain("--color-primary: #ff0055;");
    expect(css.content).toContain("--color-accent: #00d5ff;");
  });

  it("é determinístico e sem paths duplicados", () => {
    const again = generateSystemCode(manifest, "Teste SaaS");
    expect(again.files).toEqual(result.files);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("não quebra com manifest vazio", () => {
    const r = generateSystemCode({}, "Vazio");
    expect(r.files.length).toBeGreaterThan(0);
    expect(r.stats.pages).toBe(0);
  });
});
