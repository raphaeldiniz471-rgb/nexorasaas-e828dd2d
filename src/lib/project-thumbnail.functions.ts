import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "./verified-auth.middleware";
import { projectThumbnailPath } from "./project-thumbnail";

const identity = z.object({ projectId: z.string().uuid(), versionId: z.string().uuid() });

export const getProjectThumbnail = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((data: unknown) => identity.parse(data))
  .handler(async ({ data, context }) => {
    const { data: project } = await context.supabase.from("ai_builder_projects")
      .select("current_version_id").eq("id", data.projectId).eq("user_id", context.userId).maybeSingle();
    if (!project || project.current_version_id !== data.versionId) throw new Error("Prévia indisponível.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { readStoredProjectThumbnail } = await import("./project-thumbnail.server");
    return { url: await readStoredProjectThumbnail(supabaseAdmin, context.userId, data.projectId, data.versionId) };
  });

/** Owner-only source: no public preview token or external screenshot service. */
export const readProjectThumbnailSource = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((data: unknown) => identity.parse(data))
  .handler(async ({ data, context }) => {
    const { data: project, error } = await context.supabase.from("ai_builder_projects")
      .select("name,current_version_id").eq("id", data.projectId).eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!project || project.current_version_id !== data.versionId) throw new Error("Prévia indisponível.");
    const { data: version, error: versionError } = await context.supabase.from("ai_builder_versions")
      .select("html").eq("id", data.versionId).eq("project_id", data.projectId).eq("user_id", context.userId).maybeSingle();
    if (versionError) throw new Error(versionError.message);
    if (!version?.html) return { html: null };
    const { renderCanonicalSiteHtml } = await import("./site-canonical-render");
    return { html: renderCanonicalSiteHtml(version.html, project.name) };
  });

/** Store the real screenshot privately; current version is checked before every write. */
export const saveProjectThumbnail = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((data: unknown) => identity.extend({ jpeg: z.string().max(1_500_000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/) }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: project, error } = await context.supabase.from("ai_builder_projects")
      .select("current_version_id").eq("id", data.projectId).eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!project || project.current_version_id !== data.versionId) throw new Error("Prévia indisponível.");
    const base64 = data.jpeg.split(",")[1];
    if (!base64) throw new Error("Imagem inválida.");
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    if (bytes[0] !== 255 || bytes[1] !== 216 || bytes.length < 1000) throw new Error("Imagem inválida.");
    // Storage privilege follows explicit owner validation, never a caller-supplied owner.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = projectThumbnailPath(context.userId, data.projectId, data.versionId);
    const bucket = supabaseAdmin.storage.from("site-media");
    const { error: uploadError } = await bucket.upload(path, bytes, { contentType: "image/jpeg", upsert: false });
    if (uploadError && uploadError.message !== "The resource already exists" && uploadError.message !== "Duplicate") throw new Error(uploadError.message);
    const { data: signed, error: signError } = await bucket.createSignedUrl(path, 3600);
    if (signError || !signed) throw new Error("Não foi possível abrir a imagem.");
    return { url: signed.signedUrl };
  });