/**
 * NEXORA — SEMANTIC ENTITY MODEL.
 *
 * Classifica cada entidade do spec para que o Completeness Auditor saiba
 * distinguir "não implementado" de "não necessário".
 *
 * A classificação vem, nesta ordem de autoridade:
 *   1. declaração explícita na entidade (semantic / classification / kind)
 *   2. capacidades declaradas (managed / exposed / operations / readOnly)
 *   3. papel estrutural (relation table, tabela técnica, auditoria)
 *   4. heurística de nome (último recurso)
 */

export type EntitySemantic =
  | "BUSINESS_ENTITY"
  | "SYSTEM_ENTITY"
  | "AUTH_ENTITY"
  | "AUDIT_ENTITY"
  | "ANALYTICS_ENTITY"
  | "CONFIG_ENTITY"
  | "RELATION_ENTITY"
  | "FILE_ENTITY"
  | "INTERNAL_RUNTIME_ENTITY"
  | "READ_ONLY_ENTITY"
  | "PROGRAMMATIC_ENTITY"
  | "INTEGRATION_ENTITY";

export type EntityOperations = { create: boolean; read: boolean; update: boolean; delete: boolean };

export type EntityClassification = {
  name: string;
  semantic: EntitySemantic;
  userFacing: boolean;
  operations: EntityOperations;
  /** true somente quando o produto realmente precisa de uma tela CRUD. */
  requiresCrudScreen: boolean;
  reason: string;
};

const RO: EntityOperations = { create: false, read: true, update: false, delete: false };
const FULL: EntityOperations = { create: true, read: true, update: true, delete: true };

const NAME_RULES: Array<[RegExp, EntitySemantic]> = [
  [/^(sessions?|auth[_-]?.*|users?|accounts?|profiles?|user[_-]?roles?|permissions?|roles?|invites?|invitations?|tokens?|credentials?)$/i, "AUTH_ENTITY"],
  [/(audit|logs?|history|events?|activity|activities|trail)$/i, "AUDIT_ENTITY"],
  [/(metrics?|analytics|stats|kpis?|snapshots?|usage|telemetry|summar(y|ies)|statistics?|report(ing|s)?|aggregat(e|ion|ed)|overview|insights|trends)$/i, "ANALYTICS_ENTITY"],
  [/^(settings?|config|configurations?|preferences?|feature[_-]?flags?)$/i, "CONFIG_ENTITY"],
  [/^(files?|uploads?|documents?|attachments?|media|assets?)$/i, "FILE_ENTITY"],
  [/^(notifications?|jobs?|queues?|webhooks?|migrations?|cache|runtime[_-]?.*|system[_-]?.*)$/i, "SYSTEM_ENTITY"],
  [/(_|^)(pivot|join|map|mapping|link|members?|assignments?)$/i, "RELATION_ENTITY"],
];

const NON_CRUD: ReadonlySet<EntitySemantic> = new Set([
  "AUTH_ENTITY",
  "AUDIT_ENTITY",
  "ANALYTICS_ENTITY",
  "RELATION_ENTITY",
  "INTERNAL_RUNTIME_ENTITY",
  "READ_ONLY_ENTITY",
  "SYSTEM_ENTITY",
  "PROGRAMMATIC_ENTITY",
  "INTEGRATION_ENTITY",
]);

const lc = (v: unknown) => (v == null ? "" : String(v)).toLowerCase().trim();

function declaredSemantic(ent: Record<string, unknown>): EntitySemantic | null {
  const raw = lc(ent["semantic"] ?? ent["classification"] ?? ent["entityKind"] ?? ent["category"]).toUpperCase();
  const known: EntitySemantic[] = [
    "BUSINESS_ENTITY", "SYSTEM_ENTITY", "AUTH_ENTITY", "AUDIT_ENTITY", "ANALYTICS_ENTITY",
    "CONFIG_ENTITY", "RELATION_ENTITY", "FILE_ENTITY", "INTERNAL_RUNTIME_ENTITY", "READ_ONLY_ENTITY",
  ];
  return (known as string[]).includes(raw) ? (raw as EntitySemantic) : null;
}

function declaredOperations(ent: Record<string, unknown>): EntityOperations | null {
  const ops = ent["operations"] ?? ent["crud"] ?? ent["actions"];
  if (Array.isArray(ops)) {
    const set = new Set(ops.map((o) => lc(o)));
    return {
      create: set.has("create") || set.has("insert"),
      read: set.has("read") || set.has("list") || set.has("select") || set.size === 0,
      update: set.has("update") || set.has("edit"),
      delete: set.has("delete") || set.has("remove"),
    };
  }
  if (ops && typeof ops === "object") {
    const o = ops as Record<string, unknown>;
    return {
      create: Boolean(o["create"]), read: o["read"] !== false,
      update: Boolean(o["update"]), delete: Boolean(o["delete"]),
    };
  }
  return null;
}

export function classifyEntity(entIn: unknown): EntityClassification {
  const ent = (entIn ?? {}) as Record<string, unknown>;
  const name = lc(ent["name"] ?? ent["table"] ?? ent["key"]);

  let semantic = declaredSemantic(ent);
  let reason = semantic ? "declarada na spec" : "";

  if (!semantic && (ent["readOnly"] === true || ent["immutable"] === true)) {
    semantic = "READ_ONLY_ENTITY";
    reason = "entidade marcada como somente leitura";
  }
  if (!semantic && ent["internal"] === true) {
    semantic = "INTERNAL_RUNTIME_ENTITY";
    reason = "entidade interna do runtime";
  }
  if (!semantic) {
    for (const [re, sem] of NAME_RULES) {
      if (re.test(name)) { semantic = sem; reason = `padrão estrutural "${name}"`; break; }
    }
  }
  if (!semantic) { semantic = "BUSINESS_ENTITY"; reason = "entidade de negócio derivada do produto"; }

  const declaredOps = declaredOperations(ent);
  const operations = declaredOps ?? (NON_CRUD.has(semantic) ? { ...RO } : { ...FULL });

  const explicitExposed = ent["userFacing"] ?? ent["exposed"] ?? ent["managed"] ?? ent["manageable"];
  const userFacing = typeof explicitExposed === "boolean"
    ? explicitExposed
    : semantic === "BUSINESS_ENTITY" || semantic === "CONFIG_ENTITY" || semantic === "FILE_ENTITY";

  const mutable = operations.create || operations.update || operations.delete;
  // CONFIG_ENTITY também requer uma tela (settings-form), mas o auditor foi atualizado para reconhecê-la.
  const requiresCrudScreen = userFacing && mutable && (semantic === "BUSINESS_ENTITY" || semantic === "CONFIG_ENTITY");

  return { name, semantic, userFacing, operations, requiresCrudScreen, reason };
}

export function classifyEntities(entities: unknown[]): EntityClassification[] {
  return (Array.isArray(entities) ? entities : []).map(classifyEntity).filter((c) => c.name);
}
