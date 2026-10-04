import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { deriveKeys, sealDocument, openDocument, blindIndex, sha256, normalizePath } from "./crypto";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB por arquivo
const GB = 1024 ** 3;
/** Cota por PROJETO conforme o plano: Free 100 GB, Pro 1 TB, Pro+ 10 TB. */
const QUOTA_BY_PLAN: Record<string, number> = { free: 100 * GB, pro: 1024 * GB, pro_plus: 10240 * GB };
async function quotaFor(sb: { rpc: (...a: never[]) => unknown }, userId: string): Promise<number> {
  const { data } = (await (sb.rpc as (f: string, a: object) => Promise<{ data: unknown }>)("nexora_effective_plan", { _user_id: userId }));
  return QUOTA_BY_PLAN[String(data ?? "free")] ?? QUOTA_BY_PLAN.free;
}
const pid = z.string().uuid().nullable();
const keysFor = (userId: string, projectId: string | null) =>
  deriveKeys(process.env["NEXORA_VAULT_MASTER_KEY"] ?? "", `${userId}:${projectId ?? "root"}`);

export const listVault = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: pid }).parse(d))
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("nx_vault_files")
      .select("id,path,folder,name,size_bytes,encrypted_fields,version,updated_at").order("path");
    q = data.projectId ? q.eq("project_id", data.projectId) : q.is("project_id", null);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const used = (rows ?? []).reduce((s, r) => s + r.size_bytes, 0);
    return { files: rows ?? [], usedBytes: used, quotaBytes: await quotaFor(context.supabase as never, context.userId),
      tokens: (rows ?? []).reduce((s, r) => s + r.encrypted_fields.length, 0) };
  });

export const readVaultFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), reveal: z.boolean().default(false) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("nx_vault_files")
      .select("id,path,project_id,data,encrypted_fields,version,checksum").eq("id", data.id).maybeSingle();
    if (error || !row) throw new Error("NOT_FOUND");
    const sealed = row.data as Record<string, unknown>;
    const content = data.reveal ? await openDocument(await keysFor(context.userId, row.project_id), sealed) : sealed;
    return { id: row.id, path: row.path, contentJson: JSON.stringify(content),
      encryptedFields: row.encrypted_fields, version: row.version };
  });

export const writeVaultFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    projectId: pid, path: z.string().min(2).max(500),
    content: z.record(z.string(), z.unknown()), encryptFields: z.array(z.string()).max(100).default([]),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { path, folder, name } = normalizePath(data.path);
    const raw = JSON.stringify(data.content);
    const size = new TextEncoder().encode(raw).length;
    if (size > MAX_FILE_BYTES) throw new Error("FILE_TOO_LARGE");
    const sb = context.supabase;
    let eq = sb.from("nx_vault_files").select("id,version,size_bytes").eq("path", path);
    eq = data.projectId ? eq.eq("project_id", data.projectId) : eq.is("project_id", null);
    const { data: existing } = await eq.maybeSingle();
    let allQ = sb.from("nx_vault_files").select("size_bytes");
    allQ = data.projectId ? allQ.eq("project_id", data.projectId) : allQ.is("project_id", null);
    const { data: all } = await allQ;
    const used = (all ?? []).reduce((s, r) => s + r.size_bytes, 0) - (existing?.size_bytes ?? 0);
    if (used + size > (await quotaFor(sb as never, context.userId))) throw new Error("QUOTA_EXCEEDED");
    const k = await keysFor(context.userId, data.projectId);
    const sealed = await sealDocument(k, data.content, data.encryptFields);
    const row = { data: sealed.data as never, encrypted_fields: sealed.fields, blind_index: sealed.index,
      size_bytes: size, checksum: await sha256(raw) };
    const res = existing
      ? await sb.from("nx_vault_files").update({ ...row, version: existing.version + 1 }).eq("id", existing.id).select("id").single()
      : await sb.from("nx_vault_files").insert({ ...row, user_id: context.userId, project_id: data.projectId, path, folder, name }).select("id").single();
    if (res.error) throw new Error(res.error.message);
    return { id: res.data.id, path, encryptedFields: sealed.fields };
  });

export const deleteVaultFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("nx_vault_files").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Busca exata em campo criptografado sem descriptografar o banco (blind index). */
export const findVaultByField = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: pid, field: z.string().min(1).max(80), value: z.string().max(500) }).parse(d))
  .handler(async ({ data, context }) => {
    const h = await blindIndex(await keysFor(context.userId, data.projectId), data.value);
    let q = context.supabase.from("nx_vault_files").select("id,path").contains("blind_index", { [data.field]: h });
    q = data.projectId ? q.eq("project_id", data.projectId) : q.is("project_id", null);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });
