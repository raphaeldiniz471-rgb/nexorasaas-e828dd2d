/**
 * Manifesto multimódulo do Motor V2 (puro). Um projeto pode conter vários
 * submódulos isolados (loja, crm, financeiro, ia...). Cada módulo tem id,
 * telas e entidades próprias; edições miram um módulo sem tocar nos demais.
 */
export interface V2ModuleSpec {
  id: string;
  label: string;
  screens: string[];
  entities: string[];
}
export interface V2Manifest { modules: Record<string, V2ModuleSpec> }

const slug = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

export function addModule(m: V2Manifest, label: string, entities: string[] = [], screens: string[] = []): V2Manifest {
  const id = slug(label);
  if (!id) throw new Error("Nome de módulo inválido.");
  if (m.modules[id]) throw new Error(`Módulo "${label}" já existe.`);
  return { modules: { ...m.modules, [id]: { id, label, entities: entities.map(slug), screens: screens.length ? screens : [id] } } };
}

/** Atualiza apenas um módulo; os demais ficam idênticos (mesma referência). */
export function updateModule(m: V2Manifest, id: string, patch: Partial<Omit<V2ModuleSpec, "id">>): V2Manifest {
  const cur = m.modules[id];
  if (!cur) throw new Error(`Módulo "${id}" não existe.`);
  return { modules: { ...m.modules, [id]: { ...cur, ...patch, id } } };
}

export function removeModule(m: V2Manifest, id: string): V2Manifest {
  const { [id]: _drop, ...rest } = m.modules;
  return { modules: rest };
}

/** Descobre qual módulo um pedido do chat menciona (por id ou rótulo). */
export function resolveModule(m: V2Manifest, text: string): string | null {
  const t = slug(text);
  for (const mod of Object.values(m.modules)) {
    if (t.includes(mod.id) || t.includes(slug(mod.label))) return mod.id;
  }
  return null;
}

/** Nome de tabela isolado por projeto e módulo. */
export function moduleTable(projectSlug: string, moduleId: string, entity: string): string {
  return `sx_v2${slug(projectSlug)}_${slug(moduleId)}_${slug(entity)}`.slice(0, 63);
}
