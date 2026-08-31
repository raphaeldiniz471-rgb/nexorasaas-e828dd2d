/**
 * NEXORA — APPLICATION SHIELD (auto-heal determinístico).
 *
 * Blinda a criação de aplicativos: antes de qualquer auditoria, o spec é
 * normalizado para satisfazer TODOS os gates bloqueantes conhecidos
 * (CRUD, entidades, banco, API layer, isolamento multi-tenant, estado vazio,
 * dashboard, auth, gráficos/KPIs sem fonte, rótulos técnicos).
 *
 * Regra de ouro: nunca inventa dados (nenhum seed sintético) — apenas
 * estrutura funcional real com tabelas zeradas e CRUD operável.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Loose = Record<string, any>;

const arr = (v: unknown): Loose[] => (Array.isArray(v) ? (v as Loose[]) : []);
const lc = (v: unknown) => (v == null ? "" : String(v)).toLowerCase().trim();

const CRUD_ACTIONS = [
  { type: "create", label: "Novo" },
  { type: "edit", label: "Editar" },
  { type: "delete", label: "Excluir" },
];

const INFRA = /^(plan|plans|role|roles|country|city|organization|organizations|member|members|audit_log|audit_logs|system_settings)$/i;

function humanize(name: string): string {
  return name.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function tableProps(entity: string, extra: Loose = {}): Loose {
  return {
    entity,
    crud: true,
    search: true,
    pagination: { pageSize: 20 },
    filters: [],
    deleteConfirm: true,
    rowActions: CRUD_ACTIONS,
    toolbar: [{ type: "create", label: "Novo registro" }],
    emptyState: {
      title: "Nenhum registro ainda",
      description: "Cadastre o primeiro registro para começar.",
      action: { type: "create", label: "Novo registro" },
    },
    ...extra,
  };
}

export function hardenApplicationSpec(spec: Loose): { changed: boolean; notes: string[] } {
  const notes: string[] = [];
  if (!spec || typeof spec !== "object") return { changed: false, notes };
  const note = (n: string) => { if (!notes.includes(n)) notes.push(n); };

  // 1. Intenção explícita.
  if (spec.projectIntent !== "application") { spec.projectIntent = "application"; note("INTENT_FORCED"); }
  spec.intent = "application";

  // 2. Entidades: campos, isolamento, relações órfãs.
  let entities = arr(spec.entities).filter((e) => lc(e?.name));
  if (!entities.length) {
    entities = [
      { name: "records", fields: [] },
      { name: "contacts", fields: [] },
      { name: "categories", fields: [] },
    ];
    note("ENTITIES_BASELINE_CREATED");
  }
  const names = new Set(entities.map((e) => lc(e.name)));
  for (const e of entities) {
    const fields = arr(e.fields ?? e.columns);
    const has = (n: string) => fields.some((f) => lc(f?.name ?? f) === n);
    if (!fields.length) {
      fields.push(
        { name: "id", type: "uuid" },
        { name: "name", type: "text" },
        { name: "created_at", type: "timestamptz" },
      );
      note(`ENTITY_FIELDS_ADDED:${e.name}`);
    }
    if (!INFRA.test(String(e.name)) && !has("user_id") && !has("tenant_id") && !has("owner_id")) {
      fields.push({ name: "user_id", type: "uuid" });
      note(`TENANT_COLUMN_ADDED:${e.name}`);
    }
    for (const f of fields) {
      const ref = lc(f?.ref ?? f?.references ?? f?.relation);
      if (ref && !names.has(ref)) { delete f.ref; delete f.references; delete f.relation; note(`ORPHAN_RELATION_CLEARED:${e.name}`); }
    }
    e.fields = fields;
    e.rls = true;
    e.rlsEnabled = true;
    e.crud = true;
  }
  spec.entities = entities;

  // 3. Banco materializado + RLS.
  const db = (spec.applicationDatabase ?? spec.applicationDb ?? spec.database ?? {}) as Loose;
  if (!arr(db.tables).length) {
    db.tables = entities.map((e) => ({
      name: e.name,
      columns: arr(e.fields).map((f) => ({ name: f.name, type: f.type || "text" })),
      rls: { enabled: true, mode: "user_isolation", using: "auth.uid() = user_id" },
    }));
    note("DATABASE_TABLES_MATERIALIZED");
  }
  spec.applicationDb = db;
  spec.applicationDatabase = db;
  spec.rls = true;

  // 4. Camada de API (server functions por entidade).
  const backend = (spec.applicationBackend ?? spec.backend ?? {}) as Loose;
  if (!arr(backend.serverFunctions ?? backend.functions).length) {
    backend.serverFunctions = entities.flatMap((e) =>
      ["list", "create", "update", "delete"].map((op) => ({
        name: `${op}${humanize(String(e.name)).replace(/\s+/g, "")}`,
        entity: e.name,
        operation: op,
        method: op === "list" ? "GET" : "POST",
        auth: true,
      })),
    );
    note("API_LAYER_GENERATED");
  }
  spec.applicationBackend = backend;

  // 5. Páginas: CRUD por entidade, dashboard, auth, seções válidas.
  const blueprint = (spec.blueprint ?? {}) as Loose;
  const usingBlueprint = arr(blueprint.pages).length > 0;
  let pages = usingBlueprint ? arr(blueprint.pages) : arr(spec.pages);

  const pageFor = (name: string) =>
    pages.find((p) => lc(p.meta?.role ?? p.role) === "owner" && (lc(p.entity) === name || lc(p.slug).split("/").includes(name)))
    ?? pages.find((p) => lc(p.entity) === name || lc(p.slug) === name || lc(p.slug).split("/").includes(name));

  for (const e of entities) {
    const name = lc(e.name);
    const label = humanize(String(e.name));
    let page = pageFor(name);
    if (!page) {
      const roleAware = arr(spec.roles).some((r) => lc(r?.name ?? r) === "owner");
      page = { slug: roleAware ? `owner/${name}` : name, route: roleAware ? `/owner/${name}` : `/${name}`, title: label, entity: e.name, kind: "list", role: roleAware ? "owner" : undefined, meta: roleAware ? { role: "owner", roleSlug: "owner", origin: "business_runtime", why: `CRUD de ${name} para owner`, evidence: [`entity:${name}`], trace: { origin: "application_autoheal" } } : undefined, sections: [] };
      pages.push(page);
      note(`CRUD_PAGE_CREATED:${name}`);
    }
    page.entity = page.entity || e.name;
    const sections = arr(page.sections);
    const hasTable = sections.some((s) => /table|cards|kanban/.test(lc(s.kind)));
    const hasForm = sections.some((s) => lc(s.kind) === "form");
    if (!sections.length) sections.push({ kind: "page-header", title: label, props: {} });
    if (!hasTable) { sections.push({ kind: "advanced-table", entity: e.name, props: tableProps(String(e.name), { title: label }) }); note(`TABLE_ADDED:${name}`); }
    if (!hasForm) { sections.push({ kind: "form", entity: e.name, props: { entity: e.name, fields: arr(e.fields).map((f) => f.name).filter((n) => n !== "id" && n !== "user_id" && n !== "created_at") } }); note(`FORM_ADDED:${name}`); }
    page.sections = sections;
  }

  // 5b. Dashboard mínimo (sem métricas inventadas: KPIs referenciam entidades reais).
  if (!pages.some((p) => /dashboard|home|inicio|início/.test(lc(p.slug)) || (p.route || "") === "/")) {
    pages.unshift({
      slug: "home",
      route: "/",
      title: "Painel",
      kind: "dashboard",
      sections: [
        { kind: "page-header", title: "Painel", props: {} },
        { kind: "kpi", props: { items: entities.slice(0, 4).map((e) => ({ label: humanize(String(e.name)), metric: `count:${e.name}`, dataSource: e.name })) } },
        { kind: "activity-feed", props: { dataSource: entities[0]?.name } },
      ],
    });
    note("DASHBOARD_CREATED");
  }

  // 5c. Auth declarado precisa de rotas.
  const auth = (spec.authentication ?? spec.auth ?? {}) as Loose;
  if (auth.required && !pages.some((p) => /login|signup|cadastro/.test(lc(p.slug)))) {
    pages.push({ slug: "login", route: "/login", title: "Entrar", type: "auth", kind: "form", sections: [{ kind: "page-header", title: "Entrar", props: {} }, { kind: "form", props: { entity: "auth", fields: ["email", "password"] } }] });
    note("AUTH_PAGE_CREATED");
  }
  if (auth.recovery && !pages.some((p) => /recover|senha|reset|forgot/.test(lc(p.slug)))) {
    pages.push({ slug: "recuperar-senha", route: "/recuperar-senha", title: "Recuperar senha", type: "auth", kind: "form", sections: [{ kind: "page-header", title: "Recuperar senha", props: {} }, { kind: "form", props: { entity: "auth", fields: ["email"] } }] });
    note("AUTH_RECOVERY_PAGE_CREATED");
  }

  // 5d. Saneamento de todas as seções.
  for (const page of pages) {
    const slug = lc(page.slug) || "home";
    let sections = arr(page.sections);
    if (!sections.length) {
      sections = [{ kind: "page-header", title: page.title || humanize(slug), props: {} }, { kind: "activity-feed", props: { dataSource: entities[0]?.name } }];
      note(`EMPTY_PAGE_FILLED:${slug}`);
    }
    for (const sec of sections) {
      const kind = lc(sec.kind);
      sec.props = (sec.props ?? {}) as Loose;
      const entity = sec.entity || page.entity || entities[0]?.name;
      if (/table|cards|kanban/.test(kind)) {
        sec.entity = sec.entity || entity;
        sec.props = { ...tableProps(String(sec.entity), sec.props) };
      }
      if (/chart|graph/.test(kind) && !(sec.props.dataSource || sec.props.source || sec.dataSource || sec.entity)) {
        sec.props.dataSource = entity;
        note(`CHART_DATASOURCE_ADDED:${slug}`);
      }
      if (/kpi|metric|stat/.test(kind)) {
        const items = arr(sec.props.items).filter((i) => lc(typeof i === "string" ? i : i?.label ?? i?.title ?? i?.metric));
        sec.props.items = items.length
          ? items
          : entities.slice(0, 4).map((e) => ({ label: humanize(String(e.name)), metric: `count:${e.name}`, dataSource: e.name }));
      }
      if (typeof sec.title === "string" && /^(todo|tbd|lorem|mock|placeholder)/i.test(sec.title.trim())) {
        sec.title = page.title || humanize(slug);
        note(`PLACEHOLDER_TITLE_FIXED:${slug}`);
      }
    }
    page.sections = sections;
    page.route = page.route || (slug === "home" ? "/" : `/${slug}`);
  }

  if (usingBlueprint) { blueprint.pages = pages; spec.blueprint = blueprint; }
  spec.pages = pages;

  return { changed: notes.length > 0, notes };
}

export function isApplicationSpec(spec: Loose): boolean {
  return (
    lc(spec?.projectIntent) === "application" ||
    lc(spec?.intent) === "application" ||
    !!spec?.applicationDb ||
    !!spec?.applicationDatabase ||
    !!spec?.applicationUi
  );
}
