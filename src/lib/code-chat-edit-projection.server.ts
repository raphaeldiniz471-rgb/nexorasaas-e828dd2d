/**
 * NEXORA — PROJEÇÃO DA EDIÇÃO DE CÓDIGO NO CONTRATO (server-only).
 *
 * O código é função determinística do contrato materializado
 * (`builder_pages` + `page_components` + `system_specs.manifest`).
 * Se o Chat Edit muta apenas `project_files`, o Preview continua exibindo o
 * estado antigo e a próxima compilação apaga a edição.
 *
 * Este módulo aplica AS MESMAS operações no contrato, de modo que
 * recompilar reproduza exatamente o código editado. Divergência deixa de
 * ser possível por construção.
 */
import type { CodeEditOp } from "./code-chat-edit.server";

type Supa = { from: (t: string) => any };

export type ContractProjection = { applied: number; details: string[]; misses: string[] };

/** Mapa inverso: token do código → chave usada em `blueprint.design`. */
const TOKEN_TO_DESIGN: Record<string, string> = {
  primary: "primary",
  secondary: "accent",
  accent: "accent",
  background: "surface",
  foreground: "text",
  muted: "textMuted",
};

/** Substituição profunda de strings dentro do JSON de um componente. */
function replaceDeep(value: unknown, from: string, to: string, counter: { n: number }): unknown {
  if (typeof value === "string") {
    if (!value.includes(from)) return value;
    counter.n++;
    return value.split(from).join(to);
  }
  if (Array.isArray(value)) return value.map((v) => replaceDeep(v, from, to, counter));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = replaceDeep(v, from, to, counter);
    }
    return out;
  }
  return value;
}

async function applyTokenToSpec(
  db: Supa,
  projectId: string,
  token: string,
  value: string,
): Promise<string | null> {
  const { data: spec } = await db
    .from("system_specs")
    .select("id,manifest,user_id")
    .eq("project_id", projectId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!spec?.manifest) return null;

  const manifest = { ...(spec.manifest as Record<string, unknown>) };
  const blueprint = { ...((manifest["blueprint"] as Record<string, unknown> | undefined) ?? {}) };
  const design = { ...((blueprint["design"] as Record<string, unknown> | undefined) ?? {}) };

  const designKey = TOKEN_TO_DESIGN[token];
  if (designKey) design[designKey] = value;

  // Complemento: mantém o token acessível mesmo sem chave de design mapeada.
  const ds = { ...((manifest["designSystem"] as Record<string, unknown> | undefined) ?? {}) };
  const dsTokens = { ...((ds["tokens"] as Record<string, unknown> | undefined) ?? {}) };
  const colors = { ...((dsTokens["colors"] as Record<string, unknown> | undefined) ?? {}) };
  colors[token] = value;
  dsTokens["colors"] = colors;
  ds["tokens"] = dsTokens;

  blueprint["design"] = design;
  manifest["blueprint"] = blueprint;
  manifest["designSystem"] = ds;

  const { error } = await db.from("system_specs").update({ manifest }).eq("id", spec.id);
  if (error) return null;
  if (spec.user_id) {
    const { invalidateBusinessRuntimeCache } = await import("./business-runtime-factory.server");
    await invalidateBusinessRuntimeCache(projectId, spec.user_id as string);
  }
  return `contrato: token ${token} = ${value}`;
}

async function applyReplaceToContract(
  db: Supa,
  projectId: string,
  from: string,
  to: string,
): Promise<string | null> {
  const { data: pages } = await db
    .from("builder_pages")
    .select("id,title")
    .eq("project_id", projectId);

  const list = (pages ?? []) as Array<{ id: string; title: string | null }>;
  if (!list.length) return null;

  let hits = 0;

  for (const page of list) {
    if (page.title && page.title.includes(from)) {
      await db.from("builder_pages").update({ title: page.title.split(from).join(to) }).eq("id", page.id);
      hits++;
    }
  }

  const { data: comps } = await db
    .from("page_components")
    .select("id,content")
    .in("page_id", list.map((p) => p.id));

  for (const comp of (comps ?? []) as Array<{ id: string; content: unknown }>) {
    const counter = { n: 0 };
    const next = replaceDeep(comp.content, from, to, counter);
    if (!counter.n) continue;
    await db.from("page_components").update({ content: next }).eq("id", comp.id);
    hits += counter.n;
  }

  return hits ? `contrato: "${from}" → "${to}" em ${hits} nó(s)` : null;
}

/**
 * Aplica as operações do Chat Edit no contrato que o Preview consome.
 * Retorna o que foi projetado e o que ficou sem correspondência — uma
 * operação que atinge o código mas não o contrato é sinal de divergência
 * e é reportada, nunca silenciada.
 */
export async function projectCodeEditToContract(
  db: Supa,
  projectId: string,
  ops: CodeEditOp[],
): Promise<ContractProjection> {
  const details: string[] = [];
  const misses: string[] = [];

  for (const op of ops) {
    try {
      const detail =
        op.kind === "setToken"
          ? await applyTokenToSpec(db, projectId, op.token, op.value)
          : await applyReplaceToContract(db, projectId, op.from, op.to);
      if (detail) details.push(detail);
      else misses.push(op.kind === "setToken" ? `token ${op.token} sem correspondência no contrato` : `"${op.from}" sem correspondência no contrato`);
    } catch (e) {
      misses.push(`falha ao projetar operação: ${(e as Error).message}`);
    }
  }

  return { applied: details.length, details, misses };
}
