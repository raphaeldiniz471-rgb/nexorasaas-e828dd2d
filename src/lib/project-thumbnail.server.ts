import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { projectThumbnailPath } from "./project-thumbnail";

export async function readStoredProjectThumbnail(db: SupabaseClient<Database>, ownerId: string, projectId: string, versionId: string): Promise<string | null> {
  const bucket = db.storage.from("site-media");
  const folder = `${ownerId}/project-previews/${projectId}`;
  const { data: files } = await bucket.list(folder, { search: `${versionId}.jpg`, limit: 1 });
  if (!files?.some((file) => file.name === `${versionId}.jpg`)) return null;
  const { data } = await bucket.createSignedUrl(projectThumbnailPath(ownerId, projectId, versionId), 3600);
  return data?.signedUrl ?? null;
}