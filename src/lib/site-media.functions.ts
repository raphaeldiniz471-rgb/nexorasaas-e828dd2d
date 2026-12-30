import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

const BUCKET = "site-media";

export type MediaItem = {
  name: string;
  path: string;
  url: string;
  size: number;
  mime: string | null;
  createdAt: string | null;
};

export const listSiteMedia = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ folder: z.string().optional().default("") }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const prefix = `${context.userId}${data.folder ? `/${data.folder.replace(/^\/+|\/+$/g, "")}` : ""}`;
    const { data: list, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .list(prefix, { limit: 200, sortBy: { column: "created_at", order: "desc" } });
    if (error) throw new Error(error.message);
    const files = (list ?? []).filter((it) => it.id);
    const items: MediaItem[] = await Promise.all(
      files.map(async (f) => {
        const path = `${prefix}/${f.name}`;
        const { data: signed } = await supabaseAdmin.storage
          .from(BUCKET)
          .createSignedUrl(path, 60 * 60 * 24 * 7);
        return {
          name: f.name,
          path,
          url: signed?.signedUrl ?? "",
          size: (f.metadata as { size?: number } | null)?.size ?? 0,
          mime: ((f.metadata as { mimetype?: string } | null)?.mimetype as string) ?? null,
          createdAt: f.created_at ?? null,
        };
      }),
    );
    return { items };
  });

export const uploadSiteMedia = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        name: z.string().min(1).max(160),
        folder: z.string().optional().default(""),
        contentType: z.string().min(1),
        base64: z.string().min(8, "Arquivo inválido.").max(12_000_000, "Arquivo muito grande para envio."),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const safe = data.name.replace(/[^a-zA-Z0-9._-]+/g, "_");
    const path = `${context.userId}${data.folder ? `/${data.folder.replace(/^\/+|\/+$/g, "")}` : ""}/${Date.now()}_${safe}`;
    if (
      !data.base64 ||
      data.base64.length > 12_000_000 ||
      data.base64.length % 4 !== 0 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(data.base64)
    ) {
      throw new Error("Arquivo inválido ou acima do limite permitido (aproximadamente 9 MB).");
    }
    const bytes = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
    const { error } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(path, bytes, { contentType: data.contentType, upsert: false });
    if (error) throw new Error(error.message);
    const { data: signed } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrl(path, 60 * 60 * 24 * 3650);
    return { path, url: signed?.signedUrl ?? "" };
  });

export const deleteSiteMedia = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ path: z.string().min(3) }).parse(d))
  .handler(async ({ data, context }) => {
    if (!data.path.startsWith(`${context.userId}/`))
      throw new Error("Caminho inválido");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.storage.from(BUCKET).remove([data.path]);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
