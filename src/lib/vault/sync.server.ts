import { sha256 } from "./crypto";

/** Salva automaticamente o site gerado/editado no banco do projeto; o gatilho guarda a versão anterior. */
export async function syncProjectToVault(userId: string, projectId: string, html: string, prompt: string, versionId: string) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const content = { html, prompt: prompt.slice(0, 2000), versionId, savedAt: new Date().toISOString() };
    const raw = JSON.stringify(content);
    const size = new TextEncoder().encode(raw).length;
    if (size > 5 * 1024 * 1024) return;
    const path = "/projeto/site.json";
    const { data: ex } = await supabaseAdmin.from("nx_vault_files").select("id,version").eq("user_id", userId).eq("project_id", projectId).eq("path", path).maybeSingle();
    const row = { data: content as never, encrypted_fields: [], blind_index: {} as never, size_bytes: size, checksum: await sha256(raw) };
    if (ex) await supabaseAdmin.from("nx_vault_files").update({ ...row, version: ex.version + 1 }).eq("id", ex.id);
    else await supabaseAdmin.from("nx_vault_files").insert({ ...row, user_id: userId, project_id: projectId, path, folder: "/projeto", name: "site.json" });
  } catch (e) { console.error("vault sync failed", e); }
}
