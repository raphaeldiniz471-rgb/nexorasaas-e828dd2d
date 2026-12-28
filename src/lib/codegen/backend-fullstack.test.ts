import { describe, it, expect } from "vitest";
import { normalizeSemanticSystem, type RawPage } from "./semantic-normalizer";
import { compileSemanticSystem } from "./semantic-codegen";
import { CLIENT_REQUIRED_ROUTES, tableName } from "./backend-emitters";
import { planCodeEdit, applyCodeEdit, validateCodeEdit } from "../code-chat-edit.server";

const manifest = {
  systemType: "saas",
  designSystem: { tokens: { colors: { primary: "#ff0055" } } },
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
        ],
      },
    ],
  },
  permissions: [{ role: "admin", entity: "*", view: true, create: true, update: true, delete: true, transition: true }],
  flows: [{ entity: "cliente", from: "novo", to: "ativo", trigger: "ativar" }],
};

const pages: RawPage[] = [
  {
    id: "p1",
    slug: "clientes",
    title: "Clientes",
    order_index: 0,
    meta: { type: "dashboard" },
    components: [
      { type: "page-header", order_index: 0, content: { title: "Clientes", data: "cliente" } },
      { type: "advanced-table", order_index: 1, content: { data: "cliente" } },
      { type: "form", order_index: 2, content: { data: "cliente" } },
    ],
  },
];

function build() {
  return compileSemanticSystem(
    normalizeSemanticSystem({ projectName: "Teste", specVersion: 1, manifest, pages, runtime: {} }),
  );
}

describe("backend emitido (etapas 1–3)", () => {
  const result = build();
  const byPath = new Map(result.files.map((f) => [f.path, f.content]));

  it("emite backend completo", () => {
    for (const p of [
      "server/schema.sql",
      "server/api.ts",
      "server/policy.ts",
      "server/db.ts",
      "server/validation.ts",
      "server/audit.ts",
      "server/index.ts",
      "server/api.test.ts",
      ".env.example",
    ]) {
      expect(byPath.has(p), p).toBe(true);
    }
  });

  it("todas as rotas do cliente têm handler no servidor", () => {
    const api = byPath.get("server/api.ts")!;
    for (const route of CLIENT_REQUIRED_ROUTES) expect(api).toContain(route);
    expect(api).toContain('path === "/records" && method === "GET"');
    expect(api).toContain("/auth/sign-in");
  });

  it("tabela da entidade tem RLS, GRANT e tenant", () => {
    const sql = byPath.get("server/schema.sql")!;
    const t = tableName("cliente");
    expect(sql).toContain(`create table if not exists public.${t}`);
    expect(sql).toContain(`alter table public.${t} enable row level security`);
    expect(sql).toContain(`grant select, insert, update, delete on public.${t} to authenticated`);
    expect(sql).toContain(`${t}_tenant_idx`);
  });

  it("camada empresarial (etapa 5): auditoria, planos, assinaturas, webhooks, e-mail e seeds", () => {
    const sql = byPath.get("server/schema.sql")!;
    for (const t of ["app_audit_log", "app_plans", "app_subscriptions", "app_webhook_events", "app_email_outbox"]) {
      expect(sql).toContain(`create table if not exists public.${t}`);
    }
    expect(sql).toContain("insert into public.app_plans");
    expect(byPath.get("server/api.ts")!).toContain("writeAudit");
  });

  it("autorização e validação são server-side", () => {
    const api = byPath.get("server/api.ts")!;
    expect(api).toContain("validateEntityPayload");
    expect(api).toContain('can(ctx.role');
    expect(api).toContain("nextState(");
  });

  it("é determinístico", () => {
    expect(JSON.stringify(build().files)).toBe(JSON.stringify(result.files));
  });
});

describe("chat edit de código (etapa 4)", () => {
  const files = build().files;

  it("muda token de tema sem IA", () => {
    const ops = planCodeEdit("mude a cor primária para #2563eb");
    expect(ops).not.toBeNull();
    const out = applyCodeEdit(files, ops!);
    expect(out.applied).toBe(1);
    validateCodeEdit(files, out.files);
    expect(out.files.find((f) => f.path === "src/theme.css")!.content).toContain("#2563eb");
  });

  it("substitui texto e mantém paridade de API", () => {
    const ops = planCodeEdit('troque "Clientes" por "Contas"');
    expect(ops).not.toBeNull();
    const out = applyCodeEdit(files, ops!);
    expect(out.applied).toBe(1);
    validateCodeEdit(files, out.files);
    expect(out.files.some((f) => f.content.includes("Contas"))).toBe(true);
  });

  it("recusa pedido sem correspondência", () => {
    const ops = planCodeEdit('troque "texto_que_nao_existe_xyz" por "outro"');
    const out = applyCodeEdit(files, ops!);
    expect(out.applied).toBe(0);
    expect(out.rejected.length).toBe(1);
  });

  it("pedido incompreensível não gera plano", () => {
    expect(planCodeEdit("faça algo bom aí")).toBeNull();
  });
});
