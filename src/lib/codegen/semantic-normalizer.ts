/**
 * NEXORA — NORMALIZADOR SEMÂNTICO (client-safe, puro).
 *
 * FONTE DE VERDADE ÚNICA: `builder_pages` + `page_components` (a mesma
 * representação materializada que o Preview edita e executa). O manifest é
 * usado APENAS para o que não é materializado por página (entidades, tokens,
 * permissões, flows, navegação, auth) — nunca como fonte paralela de páginas.
 *
 * Saída: `SemanticSystem` — consumido pelo Codegen e pelo validador de drift.
 */
import {
  CodegenError,
  STATE_NAMES,
  ACTION_TYPES,
  slugify,
  camelCase,
  resolveSemanticRole,
  type ActionType,
  type SemanticAction,
  type SemanticEntity,
  type SemanticField,
  type SemanticFieldType,
  type SemanticFilters,
  type SemanticFlow,
  type SemanticForm,
  type SemanticNavItem,
  type SemanticPage,
  type SemanticPermission,
  type SemanticQuery,
  type SemanticRelation,
  type SemanticRole,
  type SemanticSection,
  type SemanticSystem,
  type StateName,
} from "./semantic-contract";

type AnyRec = Record<string, unknown>;

export type RawComponent = { type: string; content: AnyRec | null; order_index: number };
export type RawPage = {
  id: string;
  slug: string;
  title: string;
  order_index: number;
  meta: AnyRec | null;
  components: RawComponent[];
};

export type NormalizerInput = {
  projectName: string;
  specVersion?: number | null;
  manifest: AnyRec;
  pages: RawPage[];
};

const FIELD_TYPES: ReadonlySet<string> = new Set([
  "string", "text", "number", "boolean", "date", "image", "url", "json", "ref",
]);

const STATE_SET: ReadonlySet<string> = new Set(STATE_NAMES);
const ACTION_SET: ReadonlySet<string> = new Set(ACTION_TYPES);

const ACTION_ALIASES: Record<string, ActionType> = {
  criar: "create", novo: "create", adicionar: "create", new: "create", add: "create", create: "create",
  editar: "update", atualizar: "update", salvar: "update", save: "update", edit: "update", update: "update",
  excluir: "delete", remover: "delete", apagar: "delete", remove: "delete", delete: "delete",
  enviar: "submit", submit: "submit", pagar: "submit", confirmar: "submit", checkout: "submit",
  navegar: "navigate", navigate: "navigate", ir: "navigate", link: "navigate", abrirpagina: "navigate",
  abrir: "open", open: "open", detalhes: "open", ver: "open",
  fechar: "close", close: "close", cancelar: "close",
  atualizarlista: "refresh", refresh: "refresh", recarregar: "refresh", reload: "refresh",
  transicionar: "transition", transition: "transition", mover: "transition", avancar: "transition",
  entrar: "signIn", login: "signIn", signin: "signIn", acessar: "signIn",
  sair: "signOut", logout: "signOut", signout: "signOut",
};

/* ───────────────── manifest: entidades, tokens, permissões ───────────────── */

function asArray(v: unknown): AnyRec[] {
  return Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as AnyRec[]) : [];
}

function readFields(raw: unknown): SemanticField[] {
  return asArray(raw).map((f) => {
    const name = String(f["name"] ?? f["field"] ?? "campo");
    const t = String(f["type"] ?? "string").toLowerCase();
    const field: SemanticField = {
      name,
      type: (FIELD_TYPES.has(t) ? t : "string") as SemanticFieldType,
      label: String(f["label"] ?? name),
      required: f["required"] === true,
    };
    const ref = f["ref"];
    if (typeof ref === "string" && ref.trim()) field.ref = ref.trim();
    return field;
  });
}

function readEntities(manifest: AnyRec): SemanticEntity[] {
  const candidates: unknown[] = [
    (manifest["database"] as AnyRec | undefined)?.["entities"],
    manifest["entities"],
    ((manifest["blueprint"] as AnyRec | undefined)?.["database"] as AnyRec | undefined)?.["entities"],
  ];
  for (const c of candidates) {
    const arr = asArray(c);
    if (arr.length) {
      return arr.map((e) => {
        const name = String(e["name"] ?? "entidade");
        const fieldSource = e["fields"] ?? e["columns"] ?? (e["schema"] as AnyRec | undefined)?.["fields"];
        const states = (Array.isArray(e["states"]) ? e["states"] : [])
          .map((s) => (typeof s === "string" ? s : String((s as AnyRec)?.["name"] ?? "")))
          .filter(Boolean);
        return {
          name,
          label: String(e["label"] ?? name),
          fields: readFields(fieldSource),
          states,
        };
      });
    }
  }
  return [];
}

function readTokens(manifest: AnyRec): Record<string, string> {
  const ds = (manifest["designSystem"] as AnyRec | undefined) ?? {};
  const tokens = (ds["tokens"] as AnyRec | undefined) ?? {};
  const colors = (tokens["colors"] as AnyRec | undefined) ?? (ds["colors"] as AnyRec | undefined) ?? {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(colors)) {
    if (typeof v === "string" && v.trim()) out[slugify(k)] = v.trim();
  }
  out["primary"] ??= "#4f46e5";
  out["accent"] ??= "#0ea5e9";
  out["background"] ??= "#0b0b0f";
  out["foreground"] ??= "#f5f5f7";
  out["muted"] ??= "#9aa0aa";
  return out;
}

function readPermissions(manifest: AnyRec): SemanticPermission[] {
  const raw = asArray(manifest["permissions"] ?? (manifest["security"] as AnyRec | undefined)?.["permissions"]);
  return raw.map((p) => ({
    role: String(p["role"] ?? p["role_name"] ?? "user"),
    entity: String(p["entity"] ?? p["entity_name"] ?? "*"),
    view: p["view"] !== false && p["can_view"] !== false,
    create: p["create"] === true || p["can_create"] === true,
    update: p["update"] === true || p["can_update"] === true,
    delete: p["delete"] === true || p["can_delete"] === true,
    transition: p["transition"] === true || p["can_transition"] === true,
  }));
}

function readFlows(manifest: AnyRec, entities: SemanticEntity[]): SemanticFlow[] {
  const raw = asArray(manifest["flows"] ?? (manifest["database"] as AnyRec | undefined)?.["flows"]);
  const flows: SemanticFlow[] = raw.map((f) => ({
    entity: String(f["entity"] ?? f["entity_name"] ?? ""),
    from: String(f["from"] ?? f["from_state"] ?? ""),
    to: String(f["to"] ?? f["to_state"] ?? ""),
    trigger: String(f["trigger"] ?? "avancar"),
  })).filter((f) => f.entity && f.from && f.to);

  // Flows implícitos derivados dos estados declarados nas entidades.
  for (const e of entities) {
    for (let i = 0; i < e.states.length - 1; i++) {
      const from = e.states[i]!;
      const to = e.states[i + 1]!;
      if (!flows.some((f) => f.entity === e.name && f.from === from && f.to === to)) {
        flows.push({ entity: e.name, from, to, trigger: `para-${slugify(to)}` });
      }
    }
  }
  return flows;
}

function readRelations(entities: SemanticEntity[]): SemanticRelation[] {
  const names = new Set(entities.map((e) => e.name));
  const rel: SemanticRelation[] = [];
  for (const e of entities) {
    for (const f of e.fields) {
      if (f.type === "ref" && f.ref && names.has(f.ref)) rel.push({ from: e.name, field: f.name, to: f.ref });
    }
  }
  return rel;
}

function readAuth(manifest: AnyRec, permissions: SemanticPermission[], pages: RawPage[]): { enabled: boolean; roles: string[] } {
  const authRec = (manifest["auth"] as AnyRec | undefined) ?? {};
  const declared = authRec["enabled"] === true || String(manifest["systemType"] ?? "") === "saas";
  const hasAuthPage = pages.some((p) =>
    p.components.some((c) => String(c.type).toLowerCase() === "auth-split") ||
    /login|entrar|cadastro|signup|auth/.test(slugify(p.slug)),
  );
  const roles = new Set<string>();
  for (const r of Array.isArray(authRec["roles"]) ? authRec["roles"] : []) {
    if (typeof r === "string" && r.trim()) roles.add(r.trim());
  }
  for (const p of permissions) roles.add(p.role);
  for (const raw of asArray(manifest["roles"])) {
    const n = raw["name"] ?? raw["role"];
    if (typeof n === "string" && n.trim()) roles.add(n.trim());
  }
  const enabled = declared || hasAuthPage || permissions.length > 0;
  return { enabled, roles: Array.from(roles).sort() };
}

/* ───────────────── páginas materializadas ───────────────── */

function stableStringify(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const rec = v as AnyRec;
  return `{${Object.keys(rec).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(rec[k])}`).join(",")}}`;
}

function pageFingerprint(p: RawPage): string {
  const comps = [...p.components]
    .sort((a, b) => a.order_index - b.order_index)
    .map((c) => `${c.type}|${stableStringify(c.content ?? {})}`);
  return `${p.title}::${comps.join("||")}`;
}

/**
 * Resolução determinística de slugs. Nunca perde uma página silenciosamente:
 * - duplicata idêntica (mesmo título + mesmo conteúdo) → deduplicada;
 * - mesmo slug + mesmo título + conteúdo diferente → DUPLICATE_PAGE_SLUG;
 * - mesmo slug + títulos diferentes → sufixo determinístico (-2, -3, ...).
 */
export function resolvePageSlugs(pages: RawPage[]): RawPage[] {
  const ordered = [...pages].sort((a, b) => a.order_index - b.order_index || a.id.localeCompare(b.id));
  const bySlug = new Map<string, RawPage[]>();
  for (const p of ordered) {
    const slug = slugify(p.slug || p.title);
    const list = bySlug.get(slug) ?? [];
    list.push({ ...p, slug });
    bySlug.set(slug, list);
  }

  const out: RawPage[] = [];
  for (const [slug, list] of bySlug) {
    const unique: RawPage[] = [];
    for (const p of list) {
      const fp = pageFingerprint(p);
      if (unique.some((u) => pageFingerprint(u) === fp)) continue; // duplicata literal
      unique.push(p);
    }
    if (unique.length === 1) {
      out.push(unique[0]!);
      continue;
    }
    const conflicting = unique.filter((p, i) =>
      unique.some((o, j) => j !== i && slugify(o.title) === slugify(p.title)),
    );
    if (conflicting.length > 0) {
      throw new CodegenError(
        "DUPLICATE_PAGE_SLUG",
        `slug "${slug}" repetido com o mesmo título ("${conflicting[0]!.title}") e conteúdos diferentes — conflito real, resolva a duplicação antes de gerar código.`,
      );
    }
    unique.forEach((p, i) => out.push(i === 0 ? p : { ...p, slug: `${slug}-${i + 1}` }));
  }
  return out.sort((a, b) => a.order_index - b.order_index || a.slug.localeCompare(b.slug));
}

/* ───────────────── comportamento por seção ───────────────── */

function coerceActionType(raw: unknown): ActionType | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s) return null;
  if (ACTION_SET.has(s)) return s as ActionType;
  const key = slugify(s).replace(/-/g, "");
  return ACTION_ALIASES[key] ?? null;
}

function actionLabel(raw: unknown, type: ActionType): string {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (s) return s;
  const map: Record<ActionType, string> = {
    create: "Novo", update: "Salvar", delete: "Excluir", submit: "Enviar",
    navigate: "Ir", open: "Abrir", close: "Fechar", refresh: "Atualizar",
    transition: "Avançar", signIn: "Entrar", signOut: "Sair", custom: "Executar",
  };
  return map[type];
}

function readDeclaredActions(props: AnyRec, sectionKey: string): SemanticAction[] {
  const raw = props["actions"] ?? props["buttons"] ?? props["cta"];
  const list: unknown[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const out: SemanticAction[] = [];
  list.forEach((item, i) => {
    const rec: AnyRec = item && typeof item === "object" ? (item as AnyRec) : { type: item };
    const declared = rec["type"] ?? rec["action"] ?? rec["kind"] ?? rec["label"];
    const type = coerceActionType(declared);
    if (!type) {
      throw new CodegenError(
        "ACTION_WITHOUT_COMPILER",
        `ação "${String(declared)}" em ${sectionKey} não possui compilador — declare um dos tipos suportados (${ACTION_TYPES.join(", ")}).`,
      );
    }
    const action: SemanticAction = {
      id: camelCase(`${type}-${rec["label"] ?? rec["name"] ?? i}`),
      type,
      label: actionLabel(rec["label"] ?? rec["name"] ?? (typeof item === "string" ? item : undefined), type),
    };
    const entity = rec["entity"] ?? rec["data"];
    if (typeof entity === "string" && entity.trim()) action.entity = entity.trim();
    const to = rec["to"] ?? rec["route"] ?? rec["href"];
    if (typeof to === "string" && to.trim()) action.to = to.trim();
    const trigger = rec["trigger"];
    if (typeof trigger === "string" && trigger.trim()) action.trigger = trigger.trim();
    out.push(action);
  });
  return out;
}

const IMPLICIT_ACTIONS: Partial<Record<SemanticRole, ActionType[]>> = {
  table: ["create", "update", "delete", "refresh"],
  form: ["submit"],
  cards: ["open"],
  detail: ["update"],
  kanban: ["transition", "update"],
  filters: ["refresh", "close"],
  auth: ["signIn", "signOut"],
  settings: ["submit"],
  "page-header": ["create"],
  gallery: ["open"],
  chat: ["submit"],
};

const IMPLICIT_STATES: Partial<Record<SemanticRole, StateName[]>> = {
  table: ["loading", "error", "empty", "pagination", "query", "selected"],
  form: ["loading", "error", "success", "form"],
  cards: ["loading", "error", "empty"],
  detail: ["loading", "error", "selected"],
  kanban: ["loading", "error", "selected"],
  kpi: ["loading", "error"],
  chart: ["loading", "error", "empty"],
  filters: ["filters", "query"],
  auth: ["loading", "error", "session"],
  calendar: ["loading", "error", "empty"],
  timeline: ["loading", "error", "empty"],
  gallery: ["loading", "error", "empty", "modal"],
  "activity-feed": ["loading", "error", "empty"],
  settings: ["form", "loading", "success", "error"],
  chat: ["loading", "error", "form"],
  tabs: ["selected"],
  steps: ["selected"],
};

function readDeclaredStates(props: AnyRec, sectionKey: string): StateName[] {
  const raw = props["states"] ?? props["state"];
  const list: unknown[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const out: StateName[] = [];
  for (const s of list) {
    const name = typeof s === "string" ? s.trim() : String((s as AnyRec)?.["name"] ?? "").trim();
    if (!name) continue;
    if (!STATE_SET.has(name)) {
      throw new CodegenError(
        "STATE_NOT_SUPPORTED",
        `estado "${name}" em ${sectionKey} não é suportado — use um de: ${STATE_NAMES.join(", ")}.`,
      );
    }
    out.push(name as StateName);
  }
  return out;
}

function readItems(props: AnyRec): string[] {
  const raw = props["items"] ?? props["bullets"] ?? props["list"] ?? props["steps"] ?? props["plans"];
  if (!Array.isArray(raw)) return [];
  return raw
    .map((i) => (typeof i === "string" ? i : typeof i === "object" && i ? String((i as AnyRec)["title"] ?? (i as AnyRec)["label"] ?? "") : ""))
    .map((s) => s.trim())
    .filter(Boolean);
}

function buildForm(role: SemanticRole, props: AnyRec, entity: SemanticEntity | undefined): SemanticForm | undefined {
  const declared = readFields(props["fields"]);
  if (role !== "form" && role !== "settings" && role !== "auth" && declared.length === 0) return undefined;
  let fields = declared;
  if (!fields.length && entity) fields = entity.fields;
  if (!fields.length && role === "auth") {
    fields = [
      { name: "email", type: "string", label: "E-mail", required: true },
      { name: "password", type: "string", label: "Senha", required: true },
    ];
  }
  if (!fields.length) return undefined;
  const form: SemanticForm = {
    fields,
    submitLabel: String(props["submitLabel"] ?? props["cta"] ?? (role === "auth" ? "Entrar" : "Salvar")),
  };
  if (entity) form.entity = entity.name;
  return form;
}

function buildQuery(role: SemanticRole, props: AnyRec, entity: SemanticEntity | undefined): SemanticQuery | undefined {
  const dataRoles: SemanticRole[] = ["table", "cards", "kpi", "chart", "kanban", "calendar", "timeline", "gallery", "detail", "activity-feed", "tabs"];
  if (!entity || !dataRoles.includes(role)) return undefined;
  const query: SemanticQuery = { entity: entity.name, params: {} };
  const orderBy = props["orderBy"] ?? props["sort"];
  if (typeof orderBy === "string" && orderBy.trim()) query.orderBy = orderBy.trim();
  const limit = props["limit"];
  if (typeof limit === "number" && Number.isFinite(limit)) query.limit = Math.max(1, Math.trunc(limit));
  const params = props["params"];
  if (params && typeof params === "object") {
    for (const [k, v] of Object.entries(params as AnyRec)) {
      if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") query.params[k] = String(v);
    }
  }
  return query;
}

function buildFilters(role: SemanticRole, props: AnyRec, entity: SemanticEntity | undefined): SemanticFilters | undefined {
  const raw = props["filters"] ?? props["filterFields"];
  const declared = Array.isArray(raw)
    ? raw.map((f) => (typeof f === "string" ? f : String((f as AnyRec)?.["name"] ?? "" ))).filter(Boolean)
    : [];
  if (role !== "filters" && role !== "table" && declared.length === 0) return undefined;
  let fields = declared;
  if (!fields.length && entity) {
    fields = entity.fields.filter((f) => ["string", "boolean", "date", "ref"].includes(f.type)).slice(0, 3).map((f) => f.name);
  }
  return { fields, search: true };
}

function readRoles(props: AnyRec, meta: AnyRec): string[] {
  const raw = props["roles"] ?? props["role"] ?? meta["roles"] ?? meta["role"];
  const list: unknown[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return Array.from(new Set(list.map((r) => (typeof r === "string" ? r.trim() : "")).filter(Boolean))).sort();
}

/* ───────────────── entrada principal ───────────────── */

export function normalizeSemanticSystem(input: NormalizerInput): SemanticSystem {
  const manifest = input.manifest ?? {};
  if (typeof manifest !== "object") throw new CodegenError("INVALID_MANIFEST", "manifest não é um objeto");

  const entities = readEntities(manifest);
  const entityByName = new Map(entities.map((e) => [e.name, e]));
  const tokens = readTokens(manifest);
  const permissions = readPermissions(manifest);
  const flows = readFlows(manifest, entities);
  const relations = readRelations(entities);

  const rawPages = input.pages ?? [];
  if (!rawPages.length) {
    throw new CodegenError("NO_MATERIALIZED_PAGES", "projeto sem builder_pages materializadas — Preview e código não têm fonte comum.");
  }
  const auth = readAuth(manifest, permissions, rawPages);
  const resolved = resolvePageSlugs(rawPages);

  const pages: SemanticPage[] = resolved.map((rp) => {
    const meta = rp.meta ?? {};
    const pageType = typeof meta["type"] === "string" ? (meta["type"] as string) : undefined;
    const pageModule = typeof meta["module"] === "string" ? (meta["module"] as string) : undefined;
    const pageRoles = readRoles({}, meta);
    const comps = [...rp.components].sort((a, b) => a.order_index - b.order_index);

    const sections: SemanticSection[] = comps.map((c, idx) => {
      const kind = String(c.type ?? "").toLowerCase().trim();
      const content = (c.content ?? {}) as AnyRec;
      const props = ((content["props"] as AnyRec | undefined) ?? {}) as AnyRec;
      const merged: AnyRec = { ...content, ...props };
      const entityName = typeof content["data"] === "string" ? (content["data"] as string).trim() : "";
      const sectionKey = `${rp.slug}#${idx}:${kind}`;

      if (entityName && !entityByName.has(entityName)) {
        throw new CodegenError(
          "IMPOSSIBLE_DEPENDENCY",
          `seção ${sectionKey} referencia a entidade "${entityName}" que não existe no contrato de dados.`,
        );
      }
      const entity = entityName ? entityByName.get(entityName) : undefined;

      const role = resolveSemanticRole(kind, Boolean(entity));
      if (!role) {
        const known = resolveSemanticRole(kind, true) ?? resolveSemanticRole(kind, false);
        if (!known) {
          throw new CodegenError("UNKNOWN_SECTION_KIND", `kind "${kind || "<vazio>"}" em ${sectionKey} não pertence ao contrato semântico.`);
        }
        throw new CodegenError("SECTION_WITHOUT_DATA", `seção ${sectionKey} exige "data" apontando para uma entidade declarada.`);
      }

      const declaredActions = readDeclaredActions(merged, sectionKey);
      const implicit = (IMPLICIT_ACTIONS[role] ?? []).filter((t) => {
        if (["create", "update", "delete", "refresh", "transition"].includes(t)) return Boolean(entity);
        return true;
      });
      const actionMap = new Map<string, SemanticAction>();
      for (const t of implicit) {
        const a: SemanticAction = { id: camelCase(t), type: t, label: actionLabel(undefined, t) };
        if (entity) a.entity = entity.name;
        actionMap.set(`${t}:${a.entity ?? ""}`, a);
      }
      for (const a of declaredActions) {
        const withEntity: SemanticAction = { ...a };
        if (!withEntity.entity && entity && ["create", "update", "delete", "transition", "refresh"].includes(a.type)) {
          withEntity.entity = entity.name;
        }
        actionMap.set(`${a.type}:${withEntity.entity ?? ""}:${a.label}`, withEntity);
      }
      const actions = Array.from(actionMap.values()).sort((a, b) => a.type.localeCompare(b.type) || a.label.localeCompare(b.label));

      const states = Array.from(new Set([...(IMPLICIT_STATES[role] ?? []), ...readDeclaredStates(merged, sectionKey)])).sort();

      const section: SemanticSection = {
        index: idx,
        kind,
        role,
        items: readItems(merged),
        props: merged,
        actions,
        states,
        roles: readRoles(merged, meta),
      };
      const title = content["title"] ?? props["title"];
      if (typeof title === "string" && title.trim()) section.title = title.trim();
      if (entity) section.entity = entity.name;
      const form = buildForm(role, merged, entity);
      if (form) section.form = form;
      const query = buildQuery(role, merged, entity);
      if (query) section.query = query;
      const filters = buildFilters(role, merged, entity);
      if (filters) section.filters = filters;
      return section;
    });

    const isLanding = (pageType ?? "").toLowerCase() === "landing";
    const isPublicAuth = sections.some((s) => s.role === "auth");
    const dataEntity = sections.find((s) => s.entity)?.entity;

    const page: SemanticPage = {
      slug: rp.slug,
      title: rp.title || rp.slug,
      route: isLanding ? "/" : `/${rp.slug}`,
      protected: auth.enabled && !isLanding && !isPublicAuth,
      roles: pageRoles,
      sections,
    };
    if (pageType) page.type = pageType;
    if (pageModule) page.module = pageModule;
    if (dataEntity) page.entity = dataEntity;
    return page;
  });

  const navigation: SemanticNavItem[] = pages.map((p) => ({ label: p.title, route: p.route, roles: p.roles }));

  return {
    projectName: input.projectName || "Projeto Nexora",
    systemType: String(manifest["systemType"] ?? "saas"),
    source: "materialized",
    specVersion: input.specVersion ?? null,
    tokens,
    pages,
    entities,
    relations,
    permissions,
    flows,
    navigation,
    auth,
  };
}
