/**
 * NEXORA — VALIDAÇÃO DAS CORREÇÕES DE FIDELIDADE SEMÂNTICA.
 * Cobre: permissões camelCase, fonte única (runtime rows), soberania de
 * `props.actions`, transições a partir de system_states e tokens de design.
 */
import { describe, expect, it } from "vitest";
import { normalizeSemanticSystem, type NormalizerInput } from "./semantic-normalizer";
import { compileSemanticSystem } from "./semantic-codegen";

const manifest = {
  systemType: "saas",
  blueprint: {
    design: { primary: "#ff0055", accent: "#00d1b2", surface: "#101014", text: "#fafafa", textMuted: "#8a8a95" },
  },
  entities: [
    { name: "clientes", label: "Clientes", fields: [{ name: "nome", type: "string", label: "Nome", required: true }] },
    { name: "pedidos", label: "Pedidos", fields: [{ name: "total", type: "number", label: "Total" }], states: ["novo", "pago"] },
  ],
  permissions: [
    { role: "admin", entity: "clientes", canView: true, canCreate: true, canUpdate: true, canDelete: true },
  ],
};

const base = (over: Partial<NormalizerInput> = {}): NormalizerInput => ({
  projectName: "Fidelidade",
  specVersion: 3,
  manifest,
  pages: [
    {
      id: "p1",
      slug: "inicio",
      title: "Início",
      order_index: 0,
      meta: { type: "landing" },
      components: [{ type: "hero-split", content: { title: "Bem-vindo" }, order_index: 0 }],
    },
    {
      id: "p2",
      slug: "clientes",
      title: "Clientes",
      order_index: 1,
      meta: {},
      components: [
        { type: "data-table", content: { data: "clientes", props: { actions: ["abrir"] } }, order_index: 0 },
      ],
    },
  ],
  ...over,
});

describe("fidelidade semântica — permissões", () => {
  it("aceita camelCase do manifest (canCreate) sem colapsar para view-only", () => {
    const sys = normalizeSemanticSystem(base());
    const p = sys.permissions.find((x) => x.role === "admin" && x.entity === "clientes")!;
    expect(p.create).toBe(true);
    expect(p.update).toBe(true);
    expect(p.delete).toBe(true);
  });

  it("linhas de runtime (system_permissions) têm precedência sobre o manifest", () => {
    const sys = normalizeSemanticSystem(
      base({
        runtime: {
          permissions: [
            { role_name: "admin", entity_name: "clientes", can_view: true, can_create: false, can_update: false, can_delete: false },
          ],
        },
      }),
    );
    const p = sys.permissions.find((x) => x.role === "admin")!;
    expect(p.create).toBe(false);
    expect(sys.permissions).toHaveLength(1);
  });

  it("permissões emitidas no código refletem a fonte de verdade", () => {
    const out = compileSemanticSystem(normalizeSemanticSystem(base()));
    const perms = out.files.find((f) => f.path.endsWith("permissions.ts"))!;
    expect(perms.content).toContain("create: true");
  });
});

describe("fidelidade semântica — soberania das ações", () => {
  it("não adiciona ações implícitas quando props.actions é declarado", () => {
    const sys = normalizeSemanticSystem(base());
    const section = sys.pages.find((p) => p.slug === "clientes")!.sections[0]!;
    const types = section.actions.map((a) => a.type).sort();
    expect(types).toEqual(["open"]);
  });

  it("mantém as ações implícitas quando o usuário não declara nenhuma", () => {
    const input = base();
    input.pages[1]!.components[0]!.content = { data: "clientes" };
    const sys = normalizeSemanticSystem(input);
    const types = sys.pages.find((p) => p.slug === "clientes")!.sections[0]!.actions.map((a) => a.type);
    expect(types).toContain("create");
    expect(types).toContain("delete");
  });
});

describe("fidelidade semântica — estados e transições", () => {
  it("compila transições a partir de system_states (runtime)", () => {
    const sys = normalizeSemanticSystem(
      base({
        runtime: {
          states: [
            { entity_name: "pedidos", name: "rascunho", is_initial: true },
            { entity_name: "pedidos", name: "enviado" },
            { entity_name: "pedidos", name: "entregue", is_terminal: true },
          ],
        },
      }),
    );
    const pedidos = sys.entities.find((e) => e.name === "pedidos")!;
    expect(pedidos.states).toEqual(["rascunho", "enviado", "entregue"]);
    const transitions = sys.flows.filter((f) => f.entity === "pedidos").map((f) => `${f.from}->${f.to}`);
    expect(transitions).toContain("rascunho->enviado");
    expect(transitions).toContain("enviado->entregue");
  });

  it("emite as transições no runtime de flows", () => {
    const out = compileSemanticSystem(
      normalizeSemanticSystem(base({ runtime: { states: [{ entity_name: "pedidos", name: "a", is_initial: true }, { entity_name: "pedidos", name: "b" }] } })),
    );
    const flows = out.files.find((f) => f.path.endsWith("flows.ts"))!;
    expect(flows.content).toContain('"a"');
    expect(flows.content).toContain('"b"');
  });
});

describe("fidelidade semântica — design tokens", () => {
  it("usa blueprint.design (mesma fonte do Preview) em vez dos defaults", () => {
    const sys = normalizeSemanticSystem(base());
    expect(sys.tokens["primary"]).toBe("#ff0055");
    expect(sys.tokens["accent"]).toBe("#00d1b2");
    expect(sys.tokens["background"]).toBe("#101014");
    expect(sys.tokens["foreground"]).toBe("#fafafa");
    const out = compileSemanticSystem(sys);
    const theme = out.files.find((f) => f.path.endsWith("theme.css"))!;
    expect(theme.content).toContain("#ff0055");
  });
});
