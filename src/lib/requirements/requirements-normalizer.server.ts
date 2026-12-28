/**
 * NEXORA — REQUIREMENTS NORMALIZER (determinístico).
 * "cliente", "clientes", "Client", "clients" viram uma única entidade,
 * sem destruir a semântica original (descrição e sourceTrace são preservados).
 */
import type { RequirementsContract } from "./contract";
import { CANONICAL_ALIASES } from "./concept-lexicon";
import { normalizeText } from "./requirements-analyzer";

const PLURAL_EXCEPTIONS = new Set(["equipment", "attendance", "staff", "people"]);

export function canonicalEntityName(raw: string): string {
  const base = normalizeText(raw).trim().replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "");
  if (!base) return base;
  if (CANONICAL_ALIASES[base]) return CANONICAL_ALIASES[base]!;
  const singular = base.replace(/(oes|aes|ies|es|s)$/,"");
  if (CANONICAL_ALIASES[singular]) return CANONICAL_ALIASES[singular]!;
  if (PLURAL_EXCEPTIONS.has(base)) return base;
  if (/s$/.test(base)) return base;
  if (/y$/.test(base)) return `${base.slice(0, -1)}ies`;
  if (/(ch|sh|x|z|s)$/.test(base)) return `${base}es`;
  return `${base}s`;
}

export function canonicalRoute(raw: string): string {
  const path = raw.startsWith("/") ? raw : `/${raw}`;
  return path.toLowerCase().replace(/_/g, "-").replace(/\/+$/, "") || "/";
}

export function canonicalPermission(raw: string): string {
  const s = normalizeText(raw).replace(/\s+/g, "");
  const [entity, action] = s.includes(":") ? s.split(":") : s.split(".");
  const act = (action ?? "read").replace(/crud/, "manage");
  return `${canonicalEntityName(entity ?? "records")}.${act}`;
}

/** Normaliza nomes, rotas, permissões, estados e referências do contrato. */
export function normalizeRequirementsContract(contract: RequirementsContract): RequirementsContract {
  const rename = new Map<string, string>();
  for (const e of contract.entities) rename.set(e.name, canonicalEntityName(e.name));
  const map = (n: string) => rename.get(n) ?? canonicalEntityName(n);

  const merged = new Map<string, RequirementsContract["entities"][number]>();
  for (const e of contract.entities) {
    const name = map(e.name);
    const prev = merged.get(name);
    const fields = [...(prev?.fields ?? []), ...e.fields.map((f) => ({ ...f, type: f.type.startsWith("ref:") ? `ref:${map(f.type.slice(4))}` : f.type }))].filter(
      (f, i, arr) => arr.findIndex((x) => x.name === f.name) === i,
    );
    merged.set(name, {
      ...(prev ?? e),
      name,
      description: prev?.description || e.description,
      fields,
      requiredFields: [...new Set(fields.filter((f) => f.required).map((f) => f.name))],
      optionalFields: [...new Set(fields.filter((f) => !f.required).map((f) => f.name))],
      uniqueFields: [...new Set(fields.filter((f) => f.unique).map((f) => f.name))],
      relationships: [...new Set([...(prev?.relationships ?? []), ...e.relationships.map(map)])],
      lifecycle: [...new Set([...(prev?.lifecycle ?? []), ...e.lifecycle])],
    });
  }

  const entities = [...merged.values()];
  const known = new Set(entities.map((e) => e.name));
  const seenRoutes = new Set<string>();

  return {
    ...contract,
    entities,
    relationships: contract.relationships
      .map((r) => ({ ...r, from: map(r.from), to: map(r.to) }))
      .filter((r, i, arr) => known.has(r.from) && known.has(r.to) && arr.findIndex((x) => x.from === r.from && x.to === r.to && x.field === r.field) === i),
    permissions: contract.permissions
      .map((p) => ({ ...p, entity: map(p.entity), permission: canonicalPermission(p.permission) }))
      .filter((p, i, arr) => known.has(p.entity) && arr.findIndex((x) => x.permission === p.permission) === i),
    roles: contract.roles.map((r) => ({
      ...r,
      role: normalizeText(r.role).replace(/\s+/g, "_"),
      permissions: [...new Set(r.permissions.map(canonicalPermission))].filter((p) => known.has(p.split(".")[0]!)),
      accessibleScreens: [...new Set(r.accessibleScreens.map((s) => (s === "dashboard" ? s : map(s))))],
    })),
    states: contract.states
      .map((s) => ({ ...s, entity: map(s.entity), states: [...new Set(s.states.map((x) => normalizeText(x).replace(/\s+/g, "_")))] }))
      .filter((s) => known.has(s.entity) && s.states.length > 1)
      .map((s) => ({
        ...s,
        initial: s.states.includes(s.initial) ? s.initial : s.states[0]!,
        transitions: s.transitions.filter((t) => s.states.includes(t.from) && s.states.includes(t.to)),
      })),
    screens: contract.screens
      .map((s) => ({ ...s, route: canonicalRoute(s.route) }))
      .filter((s) => {
        if (seenRoutes.has(s.route)) return false;
        seenRoutes.add(s.route);
        return true;
      }),
    apiRequirements: contract.apiRequirements
      .map((a) => ({ ...a, path: a.path.replace(/_/g, "-").toLowerCase(), permission: canonicalPermission(a.permission) }))
      .filter((a, i, arr) => arr.findIndex((x) => x.method === a.method && x.path === a.path) === i),
    dataRequirements: { ...contract.dataRequirements, tables: entities.map((e) => e.name) },
    navigation: [...new Set(contract.navigation.map((n) => (n === "dashboard" || n === "reports" ? n : map(n))))],
  };
}
