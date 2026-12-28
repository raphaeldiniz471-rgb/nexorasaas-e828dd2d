import { describe, it, expect } from "vitest";
import { normalizeSemanticSystem, type RawPage } from "./semantic-normalizer";
import { compileSemanticSystem, CODEGEN_VERSION } from "./semantic-codegen";
import { CodegenError, KNOWN_SECTION_KINDS, resolveSemanticRole } from "./semantic-contract";
import { hasCompiler } from "./block-emitters";

const manifest = {
  systemType: "saas",
  designSystem: { tokens: { colors: { primary: "#ff0055", accent: "#00d5ff" } } },
  auth: { enabled: true, roles: ["admin", "user"] },
  database: {
    entities: [
      {
        name: "cliente",
        label: "Cliente",
        states: ["novo", "ativo"],
        fields: [
          { name: "nome", type: "string", required: true },
          { name: "valor", type: "number" },
          { name: "foto", type: "image" },
        ],
      },
      {
        name: "pedido",
        label: "Pedido",
        fields: [
          { name: "titulo", type: "string", required: true },
          { name: "cliente_id", type: "ref", ref: "cliente" },
        ],
      },
    ],
  },
  permissions: [{ role: "admin", entity: "*", view: true, create: true, update: true, delete: true, transition: true }],
  flows: [{ entity: "pedido", from: "novo", to: "pago", trigger: "pagar" }],
};

const pages: RawPage[] = [
  {
    id: "p1",
    slug: "home",
    title: "Início",
    order_index: 0,
    meta: { type: "landing" },
    components: [
      { type: "hero", order_index: 0, content: { title: "Bem-vindo", props: { subtitle: "Simples" } } },
      { type: "faq", order_index: 1, content: { title: "Dúvidas" } },
    ],
  },
  {
    id: "p2",
    slug: "login",
    title: "Entrar",
    order_index: 1,
    meta: {},
    components: [{ type: "auth-split", order_index: 0, content: { title: "Acesse" } }],
  },
  {
    id: "p3",
    slug: "clientes",
    title: "Clientes",
    order_index: 2,
    meta: { type: "dashboard", roles: ["admin"] },
    components: [
      { type: "page-header", order_index: 0, content: { title: "Clientes", data: "cliente" } },
      { type: "kpi-grid", order_index: 1, content: { data: "cliente" } },
      { type: "filters", order_index: 2, content: { data: "cliente", props: { fields: ["nome"] } } },
      { type: "advanced-table", order_index: 3, content: { data: "cliente", title: "Tabela" } },
      { type: "pagination", order_index: 4, content: {} },
    ],
  },
  {
    id: "p4",
    slug: "clientes",
    title: "Cadastro de cliente",
    order_index: 3,
    meta: {},
    components: [{ type: "form", order_index: 0, content: { data: "cliente", title: "Novo cliente" } }],
  },
  {
    id: "p5",
    slug: "pedidos",
    title: "Pedidos",
    order_index: 4,
    meta: {},
    components: [{ type: "kanban", order_index: 0, content: { data: "pedido", title: "Fluxo" } }],
  },
];

function build(overridePages: RawPage[] = pages) {
  const system = normalizeSemanticSystem({ projectName: "Fixture SaaS", specVersion: 3, manifest, pages: overridePages });
  return { system, result: compileSemanticSystem(system) };
}

describe("codegen semântico — contrato único", () => {
  it("todo kind do contrato do Preview tem papel e compilador", () => {
    for (const kind of KNOWN_SECTION_KINDS) {
      const role = resolveSemanticRole(kind, true);
      expect(role, `kind sem papel: ${kind}`).toBeTruthy();
      expect(hasCompiler(role!), `papel sem compilador: ${kind} → ${String(role)}`).toBe(true);
    }
  });

  it("kind fora do contrato falha explicitamente", () => {
    expect(() =>
      normalizeSemanticSystem({
        projectName: "X",
        manifest,
        pages: [{ id: "a", slug: "x", title: "X", order_index: 0, meta: {}, components: [{ type: "widget-magico", order_index: 0, content: {} }] }],
      }),
    ).toThrow(CodegenError);
  });

  it("projeto sem páginas materializadas bloqueia", () => {
    expect(() => normalizeSemanticSystem({ projectName: "X", manifest, pages: [] })).toThrow(/NO_MATERIALIZED_PAGES/);
  });

  it("entidade inexistente bloqueia (dependência impossível)", () => {
    expect(() =>
      normalizeSemanticSystem({
        projectName: "X",
        manifest,
        pages: [{ id: "a", slug: "x", title: "X", order_index: 0, meta: {}, components: [{ type: "table", order_index: 0, content: { data: "fantasma" } }] }],
      }),
    ).toThrow(/IMPOSSIBLE_DEPENDENCY/);
  });
});

describe("codegen semântico — emissão", () => {
  const { system, result } = build();
  const paths = result.files.map((f) => f.path);
  const get = (p: string) => result.files.find((f) => f.path === p)!;

  it("emite runtime, blocos, páginas, rotas e configuração", () => {
    expect(result.stats.generatorVersion).toBe(CODEGEN_VERSION);
    for (const p of [
      "src/lib/types.ts",
      "src/lib/data-client.ts",
      "src/lib/auth.ts",
      "src/lib/permissions.ts",
      "src/lib/flows.ts",
      "src/lib/relations.ts",
      "src/lib/entities.ts",
      "src/components/blocks/shared.tsx",
      "src/components/blocks/registry.ts",
      "src/routes.ts",
      "src/App.tsx",
      "src/main.tsx",
      "package.json",
      "tsconfig.json",
      "vite.config.ts",
      "index.html",
    ]) {
      expect(paths, `ausente: ${p}`).toContain(p);
    }
  });

  it("não perde páginas com slug duplicado", () => {
    expect(paths).toContain("src/pages/clientes.tsx");
    expect(paths).toContain("src/pages/clientes-2.tsx");
    expect(get("src/pages/clientes.tsx").content).toContain("TableBlock");
    expect(get("src/pages/clientes-2.tsx").content).toContain("FormBlock");
    expect(result.stats.pages).toBe(pages.length);
  });

  it("compila comportamento real: mutations, estados e transições", () => {
    const table = get("src/components/blocks/TableBlock.tsx").content;
    expect(table).toContain("createRecord");
    expect(table).toContain("updateRecord");
    expect(table).toContain("deleteRecord");
    expect(table).toContain("transitionRecord");
    expect(table).toContain("useState");
    expect(table).toContain("StateBanner");
    expect(get("src/components/blocks/shared.tsx").content).toContain('data-state="loading"');
    const client = get("src/lib/data-client.ts").content;
    expect(client).toContain("fetch(");
    expect(client).toContain("useRecords");
  });

  it("compila formulário com validação real", () => {
    const form = get("src/components/blocks/FormBlock.tsx").content;
    expect(form).toContain("validateForm");
    expect(form).toContain("createRecord");
    expect(form).toContain("onSubmit");
  });

  it("compila autenticação, permissões e proteção de rota", () => {
    expect(get("src/lib/auth.ts").content).toContain("AUTH_ENABLED = true");
    expect(get("src/components/blocks/AuthBlock.tsx").content).toContain("useSignIn");
    expect(get("src/lib/permissions.ts").content).toContain('"role": "admin"');
    expect(get("src/pages/clientes.tsx").content).toContain("useRouteGuard");
    expect(get("src/pages/clientes.tsx").content).toContain('"protected": true');
  });

  it("compila flows e relações declaradas", () => {
    expect(get("src/lib/flows.ts").content).toContain('"trigger": "pagar"');
    expect(get("src/lib/relations.ts").content).toContain('"to": "cliente"');
  });

  it("landing vira rota raiz e demais páginas viram rotas próprias", () => {
    const routes = get("src/routes.ts").content;
    expect(routes).toContain('{ path: "/", slug: "home"');
    expect(routes).toContain('path: "/clientes"');
    expect(routes).toContain('path: "/pedidos"');
  });

  it("registry cobre todos os kinds renderizáveis do contrato materializado", () => {
    const registry = get("src/components/blocks/registry.ts").content;
    const kinds = system.pages.flatMap((p) => p.sections.filter((s) => s.role !== "noop").map((s) => s.kind));
    for (const kind of new Set(kinds)) expect(registry).toContain(`"${kind}"`);
  });

  it("propaga tokens de design do contrato", () => {
    const css = get("src/theme.css").content;
    expect(css).toContain("--color-primary: #ff0055;");
    expect(css).toContain("--color-accent: #00d5ff;");
  });

  it("é determinístico, sem paths duplicados e sem placeholders", () => {
    const again = build().result;
    expect(again.files).toEqual(result.files);
    expect(new Set(paths).size).toBe(paths.length);
    for (const f of result.files) {
      expect(f.content.trim().length).toBeGreaterThan(0);
      expect(f.content).not.toContain("TODO");
    }
  });

  it("estatísticas refletem o comportamento compilado", () => {
    expect(result.stats.actions).toBeGreaterThan(0);
    expect(result.stats.states).toBeGreaterThan(0);
    expect(result.stats.queries).toBeGreaterThan(0);
    expect(result.stats.forms).toBeGreaterThan(0);
    expect(result.stats.authEnabled).toBe(true);
    expect(result.stats.entities).toBe(2);
  });
});
