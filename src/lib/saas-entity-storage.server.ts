/**
 * C4 — Hybrid Runtime Model.
 *
 * O Runtime continua funcionando sobre EAV (`saas_records`) por padrão
 * (modo STANDARD). Quando a entidade foi materializada fisicamente
 * (modo PRO), este resolvedor devolve a tabela física real para que os
 * consumidores leiam/escrevam no artefato próprio do SaaS.
 *
 * Regra: nenhuma decisão de negócio aqui — apenas resolução de STORAGE.
 */
export type EntityStorageType = "EAV" | "PHYSICAL";

export type EntityStorage = {
  entityKey: string;
  storageType: EntityStorageType;
  /** tabela física quando PHYSICAL; `saas_records` quando EAV */
  table: string;
  /** true quando os dados moram em `data` jsonb */
  eav: boolean;
};

type MinimalClient = {
  from: (t: string) => {
    select: (c: string) => {
      eq: (col: string, v: unknown) => {
        eq: (col: string, v: unknown) => { maybeSingle: () => Promise<{ data: unknown; error: unknown }> };
        then?: never;
      };
    };
  };
};

const EAV_TABLE = "saas_records";

export function toEntityStorage(row: { entity_key?: string; entity_storage_type?: string | null; physical_table?: string | null } | null, entityKey: string): EntityStorage {
  const type: EntityStorageType = row?.entity_storage_type === "PHYSICAL" && row?.physical_table ? "PHYSICAL" : "EAV";
  return {
    entityKey: row?.entity_key ?? entityKey,
    storageType: type,
    table: type === "PHYSICAL" ? String(row?.physical_table) : EAV_TABLE,
    eav: type === "EAV",
  };
}

/** Resolve o storage de uma entidade a partir de `saas_entity_defs`. */
export async function resolveEntityStorage(input: {
  supabase: MinimalClient;
  projectId: string;
  entityKey: string;
}): Promise<EntityStorage> {
  const { data } = await input.supabase
    .from("saas_entity_defs")
    .select("entity_key, entity_storage_type, physical_table")
    .eq("project_id", input.projectId)
    .eq("entity_key", input.entityKey)
    .maybeSingle();
  return toEntityStorage(data as never, input.entityKey);
}

/** Projeta um payload do Runtime para o formato do storage resolvido. */
export function projectPayloadForStorage(
  storage: EntityStorage,
  payload: Record<string, unknown>,
  ctx: { projectId: string; ownerId?: string | null; tenantId?: string | null },
): Record<string, unknown> {
  if (storage.eav) {
    return {
      project_id: ctx.projectId,
      owner_id: ctx.ownerId ?? null,
      tenant_id: ctx.tenantId ?? null,
      organization_id: ctx.tenantId ?? null,
      entity_key: storage.entityKey,
      data: payload,
    };
  }
  return { ...payload, tenant_id: ctx.tenantId ?? null };
}
