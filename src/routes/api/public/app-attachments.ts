import { createFileRoute } from "@tanstack/react-router";
import { attachmentMime, attachmentRequest } from "@/lib/app-attachments";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { ...cors, "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/public/app-attachments")({ server: { handlers: {
  OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
  POST: async ({ request }) => {
    if (Number(request.headers.get("content-length")) > 7_010_000) return reply({ error: "Arquivo muito grande" }, 413);
    // Bounded stream: even a chunked caller cannot allocate an unbounded request body.
    const reader = request.body?.getReader();
    if (!reader) return reply({ error: "Dados inválidos" }, 400);
    const chunks: Uint8Array[] = []; let size = 0;
    while (true) { const part = await reader.read(); if (part.done) break; size += part.value.length; if (size > 7_010_000) { await reader.cancel(); return reply({ error: "Arquivo muito grande" }, 413); } chunks.push(part.value); }
    const body = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
    let raw: unknown; try { raw = JSON.parse(new TextDecoder().decode(body)); } catch { return reply({ error: "Dados inválidos" }, 400); }
    const parsed = attachmentRequest.safeParse(raw);
    if (!parsed.success) return reply({ error: "Dados inválidos" }, 400);
    const d = parsed.data;
    const { appBusinessSession } = await import("@/lib/app-business.server");
    const session = await appBusinessSession(request, d.p);
    if ("error" in session) return reply({ error: session.error }, session.status);
    const { db, userId, bindings, tables } = session;
    const table = tables[d.e];
    if (!table) return reply({ error: "Cadastro indisponível" }, 404);
    const { data: record, error: readError } = await db.from(table as never).select("id").eq("id", d.record).eq("user_id", userId).maybeSingle();
    if (readError || !record) return reply({ error: "Registro indisponível" }, 404);
    const files = () => db.from("nx_saas_attachments");
    const scope = () => files().select("id,name,mime,size,capability,path,ready").eq("project_id", d.p).eq("user_id", userId).eq("entity", d.e).eq("record_id", d.record);
    const bucket = db.storage.from("saas-attachments");
    if (d.a === "list") {
      // Uploads never confirmed (interrupted server call) are discarded, file included.
      const { data: stale } = await scope().eq("ready", false).lt("created_at", new Date(Date.now() - 600_000).toISOString()).limit(20);
      if (stale?.length) { await bucket.remove(stale.map((f) => f.path)); await files().delete().in("id", stale.map((f) => f.id)).eq("user_id", userId); }
      const { data, error } = await scope().eq("ready", true).order("created_at", { ascending: false }).limit(20);
      return error ? reply({ error: "Não foi possível carregar anexos" }, 500) : reply({ ok: true, files: (data ?? []).map(({ path: _p, ready: _r, ...file }) => file) });
    }
    if (d.a === "upload") {
      const capability = bindings.attachments.find((a) => a.id === d.capability && a.entity === d.e);
      if (!capability || !d.name || !d.content || !/^[A-Za-z0-9+/]*={0,2}$/.test(d.content)) return reply({ error: "Anexo inválido" }, 400);
      let bytes: Uint8Array; try { bytes = Uint8Array.from(atob(d.content), (c) => c.charCodeAt(0)); } catch { return reply({ error: "Arquivo inválido" }, 400); }
      const mime = attachmentMime(bytes);
      if (!mime || (capability.media === "image" ? !mime.startsWith("image/") : mime !== "application/pdf")) return reply({ error: "Use PNG, JPG, WebP para fotos ou PDF para documentos, até 5 MB." }, 400);
      const id = crypto.randomUUID(), path = `${d.p}/${userId}/${id}`, name = d.name.replace(/[\x00-\x1f/\\]/g, "_");
      const { error: reserveError } = await files().insert({ id, project_id: d.p, user_id: userId, entity: d.e, record_id: d.record, capability: capability.id, name, mime, size: bytes.length, path });
      if (reserveError) return reply({ error: "Não foi possível anexar; confira o registro e o limite de 20 arquivos." }, 409);
      const { error: uploadError } = await bucket.upload(path, bytes, { contentType: mime, upsert: false });
      if (uploadError) { await files().delete().eq("id", id).eq("user_id", userId); return reply({ error: "Não foi possível enviar o arquivo" }, 503); }
      // Zero rows means the record was deleted while the file was travelling: nothing is kept.
      const { data: confirmed, error: readyError } = await files().update({ ready: true }).eq("id", id).eq("user_id", userId).select("id");
      if (readyError || !confirmed?.length) { await bucket.remove([path]); await files().delete().eq("id", id).eq("user_id", userId); return reply({ error: "Não foi possível confirmar o anexo" }, 503); }
      return reply({ ok: true, id });
    }
    if (!d.id) return reply({ error: "Anexo inválido" }, 400);
    const { data: file } = await scope().eq("id", d.id).maybeSingle();
    if (!file) return reply({ error: "Anexo indisponível" }, 404);
    if (d.a === "remove") {
      const removed = await files().delete().eq("id", file.id).eq("user_id", userId);
      if (removed.error) return reply({ error: "Não foi possível confirmar a remoção" }, 503);
      const { error } = await bucket.remove([file.path]);
      if (error) console.error("[app-attachments:orphan]", error.name);
      return reply({ ok: true });
    }
    if (!file.ready) return reply({ error: "Anexo ainda não confirmado" }, 409);
    const { data, error } = await bucket.download(file.path);
    if (error || !data) return reply({ error: "Não foi possível baixar o arquivo" }, 503);
    return new Response(data, { headers: { ...cors, "Cache-Control": "no-store", "Content-Type": "application/octet-stream", "Content-Disposition": "attachment", "X-Content-Type-Options": "nosniff" } });
  },
} } });